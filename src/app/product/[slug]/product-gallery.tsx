"use client";

import { useEffect, useRef, useState } from "react";

type GalleryImage = { id: string; url: string; alt: string | null };

function imageSrc(url: string) {
  if (/^https?:\/\//i.test(url)) return url;
  return `/${url.replace(/^\/+/, "")}`;
}

export function ProductGallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [failed, setFailed] = useState<Set<number>>(() => new Set());
  const mainButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const current = images[active];

  function move(direction: number) {
    if (images.length < 2) return;
    setActive((index) => (index + direction + images.length) % images.length);
  }

  useEffect(() => {
    if (!lightbox) return;
    const previouslyFocused = returnFocus.current ?? mainButton.current;
    closeButton.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setLightbox(false);
      if (event.key === "ArrowRight") move(1);
      if (event.key === "ArrowLeft") move(-1);
      if (event.key === "Tab") {
        const buttons = [...(document.querySelector(".gallery-lightbox")?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])];
        const first = buttons[0]; const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => { window.removeEventListener("keydown", onKeyDown); previouslyFocused?.focus(); returnFocus.current = null; };
  }, [lightbox, images.length]);

  function markFailed(index: number) {
    setFailed((before) => new Set(before).add(index));
  }

  function renderImage(index: number, className: string) {
    const image = images[index];
    if (!image || failed.has(index)) return <div className="gallery-fallback"><span className="mini-boiler large">HS</span><span>Image unavailable</span></div>;
    return <img className={className} src={imageSrc(image.url)} alt={image.alt || name} onError={() => markFailed(index)} />;
  }

  return (
    <div className="product-gallery">
      <div className="gallery-stage">
        {current ? (
          <button className="gallery-main" ref={mainButton} type="button" onClick={() => { returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setLightbox(true); }} aria-label="Open a larger image">
            {renderImage(active, "gallery-main-image")}
            <span className="gallery-zoom" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 5 5"/></svg></span>
          </button>
        ) : <div className="gallery-fallback"><span className="mini-boiler large">HS</span><span>Photos coming soon</span></div>}
        {images.length > 1 && <>
          <button type="button" className="gallery-arrow gallery-arrow-prev" onClick={() => move(-1)} aria-label="Previous photo">←</button>
          <button type="button" className="gallery-arrow gallery-arrow-next" onClick={() => move(1)} aria-label="Next photo">→</button>
          <span className="gallery-count">{active + 1} / {images.length}</span>
        </>}
      </div>
      {images.length > 1 && <div className="gallery-thumbnails" aria-label="Image thumbnails">
        {images.map((image, index) => <button key={image.id} type="button" className={`gallery-thumb${index === active ? " is-active" : ""}`} onClick={() => setActive(index)} aria-label={`Show photo ${index + 1}`} aria-current={index === active ? "true" : undefined}>
          {failed.has(index) ? <span className="gallery-thumb-empty">HS</span> : <img src={imageSrc(image.url)} alt="" onError={() => markFailed(index)} />}
        </button>)}
      </div>}
      {lightbox && current && <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label={`Gallery: ${name}`} onMouseDown={(event) => { if (event.target === event.currentTarget) setLightbox(false); }}>
        <button type="button" ref={closeButton} className="lightbox-close" onClick={() => setLightbox(false)} aria-label="Close viewer">×</button>
        {images.length > 1 && <button type="button" className="lightbox-arrow lightbox-prev" onClick={() => move(-1)} aria-label="Previous photo">←</button>}
        <div className="lightbox-image-wrap">{renderImage(active, "lightbox-image")}</div>
        {images.length > 1 && <button type="button" className="lightbox-arrow lightbox-next" onClick={() => move(1)} aria-label="Next photo">→</button>}
        <span className="lightbox-caption">{current.alt || name} · {active + 1} of {images.length}</span>
      </div>}
    </div>
  );
}
