export const ROOM_TYPES = ['meeting', 'boardroom', 'coworking', 'phone-booth', 'event'];

export const AMENITIES = [
  'projector',
  'whiteboard',
  'tv-screen',
  'video-conference',
  'wifi',
  'air-conditioning',
  'coffee',
  'standing-desks',
];

export const SORT_FIELDS = ['name', 'capacity', 'hourlyRate', 'floor'];

export const LIMITS = Object.freeze({
  name: { min: 2, max: 80 },
  capacity: { min: 1, max: 50 },
  hourlyRate: { min: 100, max: 100000 },
  floor: { min: -2, max: 40 },
  description: { max: 300 },
});

export const roomSchema = {
  name: { type: 'string', label: 'Name', required: true, ...LIMITS.name },
  type: { type: 'enum', label: 'Type', required: true, values: ROOM_TYPES },
  capacity: { type: 'integer', label: 'Capacity', required: true, ...LIMITS.capacity },
  hourlyRate: { type: 'number', label: 'Hourly rate', required: true, ...LIMITS.hourlyRate },
  floor: { type: 'integer', label: 'Floor', required: true, ...LIMITS.floor },
  amenities: { type: 'array', label: 'Amenities', of: AMENITIES, max: AMENITIES.length },
  description: { type: 'string', label: 'Description', ...LIMITS.description },
  isActive: { type: 'boolean', label: 'Active' },
};

export const roomApiSchema = {
  ...roomSchema,
  isActive: { type: 'boolean', label: 'Active', strict: true, required: true },
};

export const listQuerySchema = {
  q: { type: 'string', label: 'Search text', max: 100 },
  type: { type: 'enum', label: 'Type', values: ROOM_TYPES },
  active: { type: 'enum', label: 'Active', values: ['true', 'false'] },
  sort: { type: 'enum', label: 'Sort field', values: SORT_FIELDS, default: 'name' },
  order: { type: 'enum', label: 'Sort order', values: ['asc', 'desc'], default: 'asc' },
  page: { type: 'integer', label: 'Page', min: 1, max: 100000 },
  limit: { type: 'integer', label: 'Limit', min: 1, max: 50 },
};
