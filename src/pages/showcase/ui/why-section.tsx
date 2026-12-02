const reasons = [
  {
    title: "Respuesta inmediata",
    description: "El bot atiende cada consulta de WhatsApp al instante, también fuera del horario de oficina.",
  },
  {
    title: "Precios consistentes",
    description: "Cada cotización se calcula con las mismas reglas de tarifas, extras y movilidad.",
  },
  {
    title: "Cero papeles",
    description: "El adelanto, el contrato y la firma digital se resuelven en línea, desde el celular.",
  },
  {
    title: "Todo en un solo lugar",
    description: "Solicitudes, agenda y contratos conviven en el mismo panel, sin hojas de cálculo sueltas.",
  },
] as const;

export function WhySection() {
  return (
    <section className="showcase-why" aria-labelledby="why-title">
      <div className="showcase-section-inner">
        <div className="showcase-section-heading showcase-why-heading">
          <h2 id="why-title">Por qué EventPro.</h2>
          <p>Menos tiempo respondiendo mensajes y más tiempo haciendo eventos.</p>
        </div>
        <div className="showcase-why-list">
          {reasons.map(({ title, description }) => (
            <div key={title}>
              <h3 className="ep-cond">{title}</h3>
              <p>{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
