import { isVisitorId, newVisitorId, readUtmSource } from '../visits';

describe('visitas desde las redes', () => {
  it('lee la red del enlace de la bio', () => {
    expect(readUtmSource('?utm_source=tiktok')).toBe('tiktok');
    expect(readUtmSource('?utm_source=Instagram&utm_medium=bio')).toBe('instagram');
    expect(readUtmSource('a=1&utm_source=whatsapp')).toBe('whatsapp');
  });

  it('una red desconocida cuenta como «otro» y sin parámetro no se apunta nada', () => {
    expect(readUtmSource('?utm_source=facebook')).toBe('otro');
    expect(readUtmSource('?utm_source=%E0%A4%A')).toBe('otro');
    expect(readUtmSource('?utm_source=')).toBeNull();
    expect(readUtmSource('')).toBeNull();
    expect(readUtmSource('?ref=tiktok')).toBeNull();
  });

  it('crea identificadores de visitante válidos y rechaza los raros', () => {
    const id = newVisitorId();
    expect(isVisitorId(id)).toBe(true);
    expect(newVisitorId(() => 0)).toBe('00000000-0000-4000-8000-000000000000');
    expect(isVisitorId('no-es-un-id')).toBe(false);
    expect(isVisitorId(null)).toBe(false);
  });
});
