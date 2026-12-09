// A labelled stand-in for a picture that is not drawn. It shows the picture's
// text alternative as text, so a reader still gets what the picture would say.
// Every section of the five pages has a drawing now (pictures/index.ts); this is
// only the fallback for a section added later, before its picture is drawn.

export function PicturePlaceholder({ id, alt }: { id: string; alt: string }) {
  return (
    <div className="th-placeholder" role="img" aria-label={alt} data-picture={id}>
      <span className="th-placeholder-alt" aria-hidden="true">
        {alt}
      </span>
    </div>
  );
}
