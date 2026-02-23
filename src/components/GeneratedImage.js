import { useState } from 'react';
import './GeneratedImage.css';

export default function GeneratedImage({ image }) {
  const [open, setOpen] = useState(false);
  const src = `data:${image.mimeType};base64,${image.data}`;

  return (
    <>
      <div className="generated-image-card">
        <img src={src} alt={image.prompt || 'Generated'} onClick={() => setOpen(true)} />
        <div className="generated-image-actions">
          <a href={src} download="generated-image.png">
            Download
          </a>
        </div>
      </div>
      {open && (
        <div className="generated-image-modal" onClick={() => setOpen(false)}>
          <div className="generated-image-modal-content" onClick={(e) => e.stopPropagation()}>
            <img src={src} alt={image.prompt || 'Generated'} />
            <a href={src} download="generated-image.png">
              Download
            </a>
          </div>
        </div>
      )}
    </>
  );
}
