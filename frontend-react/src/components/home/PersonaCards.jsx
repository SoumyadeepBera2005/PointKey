function highlightPersonaText(text, highlights) {
  const pattern = new RegExp(`(${highlights.join('|')})`, 'g');
  return text.split(pattern).map((part, index) => (
    highlights.includes(part) ? <mark key={`${part}-${index}`}>{part}</mark> : part
  ));
}

export default function PersonaCards({ onSelectPersona }) {
  const personas = [
    {
      id: 'student',
      title: 'For Students',
      desc: 'Budget PGs, meal options, Wi-Fi & study-friendly rooms near colleges.',
      highlights: ['Budget PGs', 'Wi-Fi', 'near colleges'],
      icon: 'fa-graduation-cap',
      bgIcon: 'bg-[#0B2545]',
      textIcon: 'text-[#F97316]',
    },
    {
      id: 'family',
      title: 'For Families',
      desc: 'Verified 2 & 3 BHK apartments with bill/tax-checked owners near schools & metro.',
      highlights: ['Verified 2 & 3 BHK', 'near schools & metro'],
      icon: 'fa-house-chimney-user',
      bgIcon: 'bg-[#EA580C]',
      textIcon: 'text-white',
    },
    {
      id: 'bachelor',
      title: 'For Working Bachelors',
      desc: '100% Bachelor-Friendly flats, private rooms & flatmates with zero restrictions.',
      highlights: ['100% Bachelor-Friendly', 'zero restrictions'],
      icon: 'fa-briefcase',
      bgIcon: 'bg-[#14532D]',
      textIcon: 'text-[#A7F3D0]',
    },
  ];

  return (
    <section className="persona-cards-section relative left-1/2 mb-[26px] w-screen max-w-none -translate-x-1/2 overflow-hidden px-0 py-0">
      <div className="persona-travel-stage" aria-label="Who PointKey is for">
        <div className="persona-home" aria-hidden="true">
          <img src="/assets/persona-home.webp" alt="" />
        </div>
        {personas.map((persona, index) => (
          <div
            className="persona-travel-slot"
            key={persona.id}
            style={{ animationDelay: `${-index * 4}s` }}
          >
            <article
              className={`persona-travel-card persona-${persona.id}`}
              onClick={() => onSelectPersona?.(persona.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelectPersona?.(persona.id);
                }
              }}
              role="button"
              tabIndex={0}
            >
              <div className={`persona-travel-badge ${persona.bgIcon} ${persona.textIcon}`} aria-hidden="true">
                <i className={`fa-solid ${persona.icon}`}></i>
              </div>
              <div className="persona-travel-copy">
                <h3>{persona.title}</h3>
                <p>{highlightPersonaText(persona.desc, persona.highlights)}</p>
              </div>
            </article>
          </div>
        ))}
      </div>
    </section>
  );
}
