export default function Loading() {
  return (
    <section className="card" role="status" aria-live="polite" style={{ maxWidth: 460, margin: '48px auto', textAlign: 'center' }}>
      <p className="muted" style={{ margin: 0 }}>
        Loading Loxada Books…
      </p>
    </section>
  );
}
