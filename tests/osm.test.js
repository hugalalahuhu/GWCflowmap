import { describe, expect, it } from 'vitest';
import { categoryOf, createQueue, fromNominatim, fromOverpass, lookupCode, overpassQuery } from '../src/lib/osm';

describe('OpenStreetMap data', () => {
  it('turns a Nominatim result into a shop', () => {
    const s = fromNominatim({ osm_type: 'node', osm_id: 12, category: 'amenity', name: 'Sample Pharmacy',
      display_name: 'Sample Pharmacy, Some Road, Kathmandu', lat: '27.7', lon: '85.3', boundingbox: ['27.69', '27.71', '85.29', '85.31'] });
    expect(s).toMatchObject({ id: 'osm:node/12', name: 'Sample Pharmacy', address: 'Some Road, Kathmandu',
      location: { lat: 27.7, lng: 85.3 }, reviewable: true });
    expect(s.bounds).toEqual([[27.69, 85.29], [27.71, 85.31]]);
  });

  it('does not let towns or roads be reviewed', () => {
    expect(fromNominatim({ osm_type: 'relation', osm_id: 1, category: 'boundary', display_name: 'Town', lat: '1', lon: '2' }).reviewable).toBe(false);
  });

  it('reads Overpass points and buildings, named or not', () => {
    expect(fromOverpass({ type: 'node', id: 1, lat: 27, lon: 85, tags: { amenity: 'pharmacy' } }).name).toBe('Unnamed pharmacy');
    expect(fromOverpass({ type: 'way', id: 2, center: { lat: 27, lon: 85 }, tags: { shop: 'convenience', name: 'Corner' } }))
      .toMatchObject({ id: 'osm:way/2', name: 'Corner', location: { lat: 27, lng: 85 } });
  });

  it('builds lookup codes and ignores Google IDs', () => {
    expect(lookupCode('osm:way/45')).toBe('W45');
    expect(lookupCode('ChIJabc')).toBeNull();
  });

  it('recognises category searches but not shop names', () => {
    expect(categoryOf(' Pharmacies ')).toBe('pharmacy');
    expect(categoryOf('grocery store')).toBe('grocery');
    expect(categoryOf('City Pharmacy')).toBeNull();
  });

  it('limits Overpass to the visible area', () => {
    const q = overpassQuery('pharmacy', { south: 1, west: 2, north: 3, east: 4 });
    expect(q).toContain('nwr["amenity"="pharmacy"](1.00000,2.00000,3.00000,4.00000);');
    expect(q).toMatch(/out center 80;$/);
  });

  it('spaces requests apart and survives a failure', async () => {
    const queue = createQueue(60);
    const times = [];
    const first = queue(async () => { times.push(Date.now()); throw new Error('x'); });
    const second = queue(async () => { times.push(Date.now()); return 2; });
    await expect(first).rejects.toThrow('x');
    await expect(second).resolves.toBe(2);
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(55);
  });
});
