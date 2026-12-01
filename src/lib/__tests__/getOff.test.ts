import { checkGetOffTag, getOffSummary } from '../getOff';

describe('bajarse con la pegatina', () => {
  it('vale la pegatina de mi coche, aunque venga en minúsculas o con espacios', () => {
    expect(checkGetOffTag('RAYO2026', 'RAYO2026')).toBeNull();
    expect(checkGetOffTag(' rayo2026 ', 'RAYO2026')).toBeNull();
  });

  it('avisa si es la de otro coche o no es de COPI', () => {
    expect(checkGetOffTag('OTRO1234', 'RAYO2026')).toBe(
      'Esta pegatina es de otro coche (OTRO1234). Acerca el móvil a la del coche en el que vas.',
    );
    expect(checkGetOffTag('??', 'RAYO2026')).toBe('Esta pegatina no es de COPI.');
  });

  it('explica lo que se paga al bajarse', () => {
    expect(getOffSummary(true)).toMatch(/km que has ido dentro/);
    expect(getOffSummary(false)).toMatch(/no pagas nada/);
  });
});
