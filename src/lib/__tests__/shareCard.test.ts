import { buildShareCard, shareFileName, type ShareCardInput } from '../shareCard';

const base: ShareCardInput = {
  destinationName: 'Sevilla',
  carName: 'Ibiza',
  endedAt: '2026-11-29T18:00:00Z',
  distanceM: 138_400,
  durationS: 5_460,
  people: 4,
  co2Kg: 24.9,
  song: { title: 'Bulerías', artist: 'Camarón' },
  winners: [{ name: 'Bea', points: 260 }],
  photoUrls: ['https://a/1.jpg', null, 'https://a/2.jpg', 'https://a/3.jpg', 'https://a/4.jpg'],
};

describe('buildShareCard', () => {
  it('pone el destino, los km y las cifras del viaje', () => {
    const card = buildShareCard(base);
    expect(card.title).toBe('Rumbo a Sevilla');
    expect(card.heroValue).toContain('138');
    expect(card.heroLabel).toBe('recorridos juntos en 1 h 31 min');
    expect(card.stats.map((s) => s.label)).toEqual(['Personas en el coche', 'CO₂ ahorrado']);
    expect(card.stats[1]?.value).toBe('24,9 kg');
    expect(card.overline).toContain('2026');
  });

  it('la canción, el ganador y como mucho 3 fotos', () => {
    const card = buildShareCard(base);
    expect(card.song).toEqual({ title: 'Bulerías', artist: 'Camarón' });
    expect(card.winner).toBe('Bea (260 pts)');
    expect(card.photos).toEqual(['https://a/1.jpg', 'https://a/2.jpg', 'https://a/3.jpg']);
  });

  it('con empate, los nombra a todos', () => {
    const card = buildShareCard({ ...base, winners: [{ name: 'Bea', points: 100 }, { name: 'Carlos', points: 100 }] });
    expect(card.winner).toBe('Empate: Bea y Carlos (100 pts)');
    expect(card.message).toContain('un empate entre Bea y Carlos');
  });

  it('sin destino, ni música, ni juegos', () => {
    const card = buildShareCard({ ...base, destinationName: null, song: null, winners: [{ name: 'Bea', points: 0 }], photoUrls: [], people: 1 });
    expect(card.title).toBe('Un viaje en el Ibiza');
    expect(card.song).toBeNull();
    expect(card.winner).toBeNull();
    expect(card.stats[0]).toEqual({ label: 'Persona en el coche', value: '1' });
    expect(card.message).toMatch(/Hecho con COPI/);
  });

  it('marca las demostraciones', () => {
    expect(buildShareCard({ ...base, isDemo: true }).overline).toMatch(/^Demostración · /);
  });
});

describe('shareFileName', () => {
  it('nombre sin acentos ni espacios, con la fecha', () => {
    expect(shareFileName('Plaza de España, Córdoba', '2026-11-29T18:00:00Z')).toBe('copi-plaza-de-espana-cordoba-2026-11-29.png');
    expect(shareFileName(null, null)).toBe('copi-viaje.png');
  });
});
