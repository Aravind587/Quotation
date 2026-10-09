export const ROOM_CATEGORY_MAP: Record<string, string> = {
  'Living Room':    'living',
  'Master Bedroom': 'bedroom',
  'Kids Bedroom':   'bedroom',
  'Kitchen':        'kitchen',
  'Bathroom':       'bathroom',
  'Wardrobe':       'wardrobe',
  'Flooring':       'flooring',
};

export function getRoomCategory(roomName: string): string {
  return ROOM_CATEGORY_MAP[roomName] ?? roomName.toLowerCase();
}
