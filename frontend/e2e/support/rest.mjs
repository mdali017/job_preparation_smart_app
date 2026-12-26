// The part of PostgREST's query language that this project uses, turned into SQL.

const name = (value) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(value)) throw new Error(`Unexpected name: ${value}`);
  return `"${value}"`;
};
const column = (path) => path.split('.').map(name).join('.');

/** Splits at commas that are not inside brackets or quotes. */
function splitList(text) {
  const parts = [];
  let depth = 0;
  let quoted = false;
  let current = '';
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    if (!quoted && char === '(') depth += 1;
    if (!quoted && char === ')') depth -= 1;
    if (char === ',' && depth === 0 && !quoted) {
      parts.push(current);
      current = '';
    } else current += char;
  }
  return current ? [...parts, current] : parts;
}

const OPERATORS = { eq: '=', neq: '<>', ilike: 'ILIKE', lt: '<', lte: '<=', gt: '>', gte: '>=' };

function condition(path, expression, values) {
  const negated = expression.startsWith('not.');
  const rest = negated ? expression.slice(4) : expression;
  const dot = rest.indexOf('.');
  const operator = rest.slice(0, dot);
  const value = rest.slice(dot + 1);
  const left = column(path);
  let sql;
  if (operator === 'is') sql = `${left} IS ${value === 'null' ? 'NULL' : value}`;
  else if (operator === 'in') {
    const items = splitList(value.slice(1, -1)).map((item) => item.replace(/^"|"$/g, ''));
    sql = items.length
      ? `${left}::text IN (${items.map((item) => `$${values.push(item)}`)})`
      : 'false';
  } else if (OPERATORS[operator]) {
    const ordered = ['lt', 'lte', 'gt', 'gte'].includes(operator);
    const isTime = /^\d{4}-\d\d-\d\dT/.test(value);
    const cast = isTime ? '::timestamptz' : ordered ? '::uuid' : '';
    sql = `${left}${ordered || isTime ? '' : '::text'} ${OPERATORS[operator]} $${values.push(value)}${cast}`;
  } else throw new Error(`Unknown operator: ${operator}`);
  return negated ? `NOT (${sql})` : `(${sql})`;
}

function logic(body, joiner, table, values) {
  const parts = splitList(body).map((part) => {
    const nested = /^(and|or)\((.*)\)$/s.exec(part);
    if (nested) return logic(nested[2], nested[1].toUpperCase(), table, values);
    const dot = part.indexOf('.');
    return condition(`${table}.${part.slice(0, dot)}`, part.slice(dot + 1), values);
  });
  return `(${parts.join(` ${joiner} `)})`;
}

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'columns', 'on_conflict']);

function readQuery(table, params, values) {
  const selected = splitList((params.get('select') ?? '*').replace(/\s/g, ''));
  let join = '';
  const columns = [];
  for (const item of selected) {
    const inner = /^(\w+)!inner\(/.exec(item);
    const many = /^(\w+)\((.*)\)$/.exec(item);
    if (inner) {
      const other = inner[1];
      join += ` JOIN ${name(other)} ON ${name(other)}.id = ${name(table)}.${name(`${other.replace(/s$/, '')}_id`)}`;
    } else if (many) {
      const key = name(`${table.replace(/s$/, '')}_id`);
      columns.push(
        `(SELECT coalesce(json_agg(r), '[]') FROM (SELECT ${many[2].split(',').map(name)} FROM ${name(many[1])} WHERE ${key} = ${name(table)}.id) r) AS ${name(many[1])}`
      );
    } else columns.push(item === '*' ? '*' : `${name(table)}.${name(item)}`);
  }

  const filters = [];
  for (const [key, value] of params) {
    if (RESERVED.has(key)) continue;
    filters.push(
      key === 'or' || key === 'and'
        ? logic(value.slice(1, -1), key.toUpperCase(), table, values)
        : condition(key.includes('.') ? key : `${table}.${key}`, value, values)
    );
  }
  const order = (params.get('order') ?? '')
    .split(',')
    .filter(Boolean)
    .map((item) => {
      const [field, direction] = item.split('.');
      return `${name(table)}.${name(field)} ${direction === 'desc' ? 'DESC' : 'ASC'}`;
    });
  return {
    columns: columns.join(', '),
    join,
    where: filters.length ? ` WHERE ${filters.join(' AND ')}` : '',
    order: order.length ? ` ORDER BY ${order.join(', ')}` : '',
    limit: params.get('limit') ? ` LIMIT ${Number(params.get('limit'))}` : '',
  };
}

const jsonRows = async (tx, sql, values) =>
  (await tx.query(`SELECT coalesce(json_agg(r), '[]') AS rows FROM (${sql}) r`, values)).rows[0].rows;

async function callFunction(tx, fn, args) {
  name(fn);
  const { rows } = await tx.query(
    `SELECT proretset, unnest(proargnames[1:pronargs]) AS arg,
            format_type(unnest(string_to_array(proargtypes::text, ' ')::oid[]), null) AS type
     FROM pg_proc WHERE proname = $1 AND pronamespace = 'public'::regnamespace`,
    [fn]
  );
  const values = [];
  const list = Object.entries(args ?? {}).map(([key, value]) => {
    const type = rows.find((row) => row.arg === key)?.type;
    if (!type) throw Object.assign(new Error(`No function ${fn}(${key})`), { code: 'PGRST202' });
    const text =
      value === null || typeof value !== 'object'
        ? value === null ? null : String(value)
        : type.endsWith('[]')
          ? `{${value.map((item) => `"${item}"`)}}`
          : JSON.stringify(value);
    return `${name(key)} => $${values.push(text)}::text::${type}`;
  });
  const result = await tx.query(`SELECT to_json(r) AS row FROM public.${fn}(${list}) r`, values);
  const { rows: kind } = await tx.query('SELECT proretset FROM pg_proc WHERE proname = $1', [fn]);
  const found = result.rows.map((row) => row.row);
  return kind[0].proretset ? found : (found[0] ?? null);
}

/** Runs one REST call inside the caller's transaction and returns what the API would. */
export async function runRest(tx, { method, path, params, body, prefer }) {
  if (path.startsWith('rpc/')) return callFunction(tx, path.slice(4), body);
  const values = [];
  const table = path;
  const query = readQuery(table, params, values);
  const target = `public.${name(table)}`;

  if (method === 'GET') {
    return jsonRows(
      tx,
      `SELECT ${query.columns} FROM ${target}${query.join}${query.where}${query.order}${query.limit}`,
      values
    );
  }

  let sql;
  if (method === 'POST') {
    const rows = Array.isArray(body) ? body : [body];
    const columns = [...new Set(rows.flatMap(Object.keys))].map(name);
    const updates = columns.map((c) => `${c} = EXCLUDED.${c}`);
    const conflict = !prefer.includes('resolution=')
      ? ''
      : ` ON CONFLICT (${params.get('on_conflict').split(',').map(name)}) ${
          prefer.includes('merge-duplicates') ? `DO UPDATE SET ${updates}` : 'DO NOTHING'
        }`;
    sql = `INSERT INTO ${target} (${columns}) SELECT ${columns}
           FROM json_populate_recordset(null::${target}, $${values.push(JSON.stringify(rows))}::text::json)${conflict}`;
  } else if (method === 'PATCH') {
    const source = `json_populate_record(null::${target}, $${values.push(JSON.stringify(body))}::text::json)`;
    const sets = Object.keys(body).map((c) => `${name(c)} = (SELECT s.${name(c)} FROM ${source} s)`);
    sql = `UPDATE ${target} SET ${sets}${query.where}`;
  } else if (method === 'DELETE') sql = `DELETE FROM ${target}${query.where}`;
  else throw new Error(`Unexpected method: ${method}`);

  if (!prefer.includes('return=representation')) {
    await tx.query(sql, values);
    return null;
  }
  const plain = query.columns.replaceAll(`${name(table)}.`, '');
  const { rows } = await tx.query(
    `WITH changed AS (${sql} RETURNING *) SELECT coalesce(json_agg(r), '[]') AS rows FROM (SELECT ${plain} FROM changed) r`,
    values
  );
  return rows[0].rows;
}
