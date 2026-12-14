'use client';

import { useEffect, useState } from 'react';
import { ImagePlus } from 'lucide-react';

type FilePreviewFieldProps = {
  name: string;
  label: string;
  accept: string;
  multiple?: boolean;
  required?: boolean;
  helper?: string;
  onFilesChange?: (files: File[]) => void;
  disabled?: boolean;
};

type PreviewItem = {
  name: string;
  url: string;
};

export function FilePreviewField({
  name,
  label,
  accept,
  multiple = false,
  required = false,
  helper,
  onFilesChange,
  disabled = false,
}: FilePreviewFieldProps) {
  const [previews, setPreviews] = useState<PreviewItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    return () => {
      for (const item of previews) {
        URL.revokeObjectURL(item.url);
      }
    };
  }, [previews]);

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    onFilesChange?.(files);
    setTotalCount(files.length);
    const next = files.slice(0, multiple ? 6 : 1).map((file) => ({
      name: file.name,
      url: URL.createObjectURL(file),
    }));
    setPreviews(next);
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <label>
        <span>{label}</span>
        {helper && (
          <small className="muted" style={{ fontWeight: 400 }}>
            {helper}
          </small>
        )}
        <input
          type="file"
          name={name}
          accept={accept}
          multiple={multiple}
          required={required}
          disabled={disabled}
          onChange={onChange}
        />
      </label>

      {totalCount > 0 && (
        <div
          style={{
            padding: 12,
            borderRadius: 'var(--lx-radius-sm)',
            border: '1px dashed var(--lx-border-strong)',
            background: 'var(--lx-bg)',
          }}
        >
          <p className="muted" style={{ margin: '0 0 8px', fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
            <ImagePlus className="ico-sm" />
            {totalCount} {totalCount === 1 ? 'image selected' : 'images selected'}
            {totalCount > 6 ? ' (showing first 6 previews)' : ''}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {previews.map((item, index) => (
              <div key={`${item.name}-${index}`} style={{ width: multiple ? 74 : 112 }}>
                <div
                  style={{
                    aspectRatio: '2 / 3',
                    borderRadius: 8,
                    overflow: 'hidden',
                    border: '1px solid var(--lx-border)',
                    background: 'var(--lx-cream)',
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt={item.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
                <p
                  className="muted"
                  style={{
                    margin: '4px 0 0',
                    fontSize: 11,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={item.name}
                >
                  {item.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
