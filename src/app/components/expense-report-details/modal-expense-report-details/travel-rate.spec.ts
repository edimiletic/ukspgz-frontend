import { roundTripTravelRate } from './travel-rate';

describe('roundTripTravelRate', () => {
  const rates: Record<string, Record<string, number>> = {
    Zagreb: { Split: 410 },
    Varaždin: { Zagreb: 90 }
  };

  it('vraća iznos upisan za taj smjer', () => {
    expect(roundTripTravelRate(rates, 'Zagreb', 'Split')).toBe(410);
  });

  it('koristi suprotni smjer kad povratno putovanje nije upisano', () => {
    expect(roundTripTravelRate(rates, 'Zagreb', 'Varaždin')).toBe(90);
  });

  it('ne zamjenjuje upisani iznos drugačijim povratom', () => {
    const uneven = {
      Pula: { Rijeka: 110 },
      Rijeka: { Pula: 605 }
    };
    expect(roundTripTravelRate(uneven, 'Pula', 'Rijeka')).toBe(110);
    expect(roundTripTravelRate(uneven, 'Rijeka', 'Pula')).toBe(605);
  });

  it('vraća null kad nijedan smjer nije upisan', () => {
    expect(roundTripTravelRate(rates, 'Zagreb', 'Osijek')).toBeNull();
    expect(roundTripTravelRate(rates, '', 'Split')).toBeNull();
  });
});
