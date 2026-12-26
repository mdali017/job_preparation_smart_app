'use client';

import { useState } from 'react';
import { RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import type { ImportPage } from '../types/imports.types';
import { turnRight, type Rotation } from '../utils/pageImages';
import { Button } from '@/components/ui/formControls';

const ZOOM_STEPS = [1, 1.5, 2, 3];

export function PagePhoto({ page }: { page: ImportPage }) {
  const [zoom, setZoom] = useState(0);
  const [rotation, setRotation] = useState<Rotation>(0);
  const sideways = rotation % 180 !== 0;

  return (
    <div className="space-y-2">
      <div className="h-[60vh] overflow-auto rounded-xl border border-[var(--border-default)] bg-[var(--bg-muted)] lg:h-[calc(100dvh-13rem)]">
        {page.image_url ? (
          <div
            style={{ width: `${(ZOOM_STEPS[zoom] ?? 1) * 100}%` }}
            className={sideways ? 'flex aspect-square items-center justify-center' : ''}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- private signed link that expires, not an optimizable asset */}
            <img
              src={page.image_url}
              alt={`আপলোড করা পাতা: ${page.original_name ?? page.page_no}`}
              style={{ transform: `rotate(${rotation}deg)` }}
              className={sideways ? 'max-h-full max-w-full object-contain' : 'w-full'}
            />
          </div>
        ) : (
          <p className="p-6 text-center text-sm text-[var(--text-muted)]">ছবিটি দেখানো যাচ্ছে না।</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button aria-label="ছোট করুন" disabled={zoom === 0} onClick={() => setZoom((z) => z - 1)}>
          <ZoomOut aria-hidden="true" className="h-4 w-4" />
        </Button>
        <Button
          aria-label="বড় করুন"
          disabled={zoom === ZOOM_STEPS.length - 1}
          onClick={() => setZoom((z) => z + 1)}
        >
          <ZoomIn aria-hidden="true" className="h-4 w-4" />
        </Button>
        <Button onClick={() => setRotation(turnRight)}>
          <RotateCw aria-hidden="true" className="h-4 w-4" />
          ঘোরান
        </Button>
      </div>
    </div>
  );
}
