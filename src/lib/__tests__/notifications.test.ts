import { pushStatusText, safeNotificationUrl, urlFromNotification } from '../notifications';

const TRIP = '0f8fad5b-d9cb-469f-a165-70867728950e';

describe('notificaciones push', () => {
  it('solo abre las pantallas que manda la base de datos', () => {
    expect(safeNotificationUrl(`/resumen/${TRIP}`)).toBe(`/resumen/${TRIP}`);
    expect(safeNotificationUrl(`/sala/${TRIP}/musica`)).toBe(`/sala/${TRIP}/musica`);
    expect(safeNotificationUrl(`/sala/${TRIP}`)).toBe(`/sala/${TRIP}`);
    expect(safeNotificationUrl('/cuentas')).toBe('/cuentas');
    expect(safeNotificationUrl('https://malo.example')).toBeNull();
    expect(safeNotificationUrl('/conductor')).toBeNull();
    expect(safeNotificationUrl(`/sala/${TRIP}/otra`)).toBeNull();
    expect(safeNotificationUrl(42)).toBeNull();
  });

  it('encuentra la ruta venga como venga el aviso', () => {
    expect(urlFromNotification({ content: { data: { url: '/cuentas' } } })).toBe('/cuentas');
    expect(urlFromNotification({ content: { data: { body: JSON.stringify({ url: `/resumen/${TRIP}` }) } } })).toBe(`/resumen/${TRIP}`);
    expect(urlFromNotification({ content: { data: {} }, trigger: { remoteMessage: { data: { url: `/sala/${TRIP}/musica` } } } })).toBe(
      `/sala/${TRIP}/musica`,
    );
    expect(urlFromNotification({ content: { data: { body: 'no es json' } } })).toBeNull();
    expect(urlFromNotification(null)).toBeNull();
  });

  it('explica cada estado en Perfil', () => {
    expect(pushStatusText('activadas')).toMatch(/aunque tengas COPI cerrada/);
    expect(pushStatusText('denegadas')).toMatch(/ajustes del móvil/);
    expect(pushStatusText('no_disponible')).toMatch(/web/);
    expect(pushStatusText('no_disponible_iphone')).toMatch(/iPhone/);
    expect(pushStatusText('sin_configurar')).toMatch(/google-services\.json/);
  });
});
