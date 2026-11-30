import React, { useEffect, useState } from 'react';
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface ImageLightboxProps {
  src: string | null;
  alt: string;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({ src, alt, onClose }) => {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    setScale(1);
  }, [src]);

  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="mk-lightbox-backdrop"
      onClick={onClose}
      onWheel={(e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.15 : -0.15;
        setScale((s) => Math.max(0.3, Math.min(5, Number((s + delta).toFixed(2)))));
      }}
    >
      <div className="mk-lightbox-toolbar" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          title="缩小"
          onClick={() => setScale((s) => Math.max(0.3, Number((s - 0.2).toFixed(2))))}
        >
          <ZoomOut size={16} />
        </button>
        <span>{Math.round(scale * 100)}%</span>
        <button
          type="button"
          title="放大"
          onClick={() => setScale((s) => Math.min(5, Number((s + 0.2).toFixed(2))))}
        >
          <ZoomIn size={16} />
        </button>
        <button type="button" title="重置比例" onClick={() => setScale(1)}>
          <RotateCcw size={15} />
        </button>
        <button type="button" title="关闭 (Esc)" onClick={onClose}>
          <X size={17} />
        </button>
      </div>

      <img
        src={src}
        alt={alt}
        className="mk-lightbox-img"
        style={{ transform: `scale(${scale})` }}
        onClick={(e) => e.stopPropagation()}
      />

      {alt && <div className="mk-lightbox-caption">{alt}</div>}
    </div>
  );
};
