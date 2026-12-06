export const ROOM_CATEGORY_MAP: Record<string, string> = {
  'Living Room':    'living',
  'Master Bedroom': 'bedroom',
  'Kids Bedroom':   'bedroom',
  'Guest Bedroom':  'bedroom',
  'Parents Bedroom':'bedroom',
  'Kitchen':        'kitchen',
  'Dining Room':    'living',
  'Bathroom':       'bathroom',
  'Master Bathroom':'bathroom',
  'Common Bathroom':'bathroom',
  'Wardrobe':       'wardrobe',
  'Walk-in Closet': 'wardrobe',
  'Flooring':       'flooring',
  'Foyer / Entry':  'living',
  'Balcony':        'flooring',
  'Pooja Room':     'living',
};

export function getRoomCategory(roomName: string): string {
  if (ROOM_CATEGORY_MAP[roomName]) {
    return ROOM_CATEGORY_MAP[roomName];
  }
  const lower = roomName.toLowerCase();
  if (lower.includes('bed')) return 'bedroom';
  if (lower.includes('kitchen')) return 'kitchen';
  if (lower.includes('bath') || lower.includes('toilet') || lower.includes('powder')) return 'bathroom';
  if (lower.includes('wardrobe') || lower.includes('closet') || lower.includes('dress')) return 'wardrobe';
  if (lower.includes('floor') || lower.includes('tile')) return 'flooring';
  if (lower.includes('living') || lower.includes('hall') || lower.includes('drawing') || lower.includes('dining') || lower.includes('foyer') || lower.includes('pooja')) return 'living';
  return 'living';
}

/**
 * Returns all categories relevant to a given room so the user sees everything
 * appropriate for that space (e.g. Wardrobes and Bedroom furniture in Bedrooms).
 */
export function getRecommendedCategoryIds(roomName: string): string[] {
  const primary = getRoomCategory(roomName);
  switch (primary) {
    case 'bedroom':
      return ['bedroom', 'wardrobe'];
    case 'living':
      return ['living', 'flooring'];
    case 'kitchen':
      return ['kitchen'];
    case 'bathroom':
      return ['bathroom'];
    case 'wardrobe':
      return ['wardrobe', 'bedroom'];
    case 'flooring':
      return ['flooring'];
    default:
      return [primary];
  }
}

export function getRoomIcon(roomName: string): string {
  const lower = roomName.toLowerCase();
  if (lower.includes('bed') || lower.includes('nursery') || lower.includes('elderly')) return 'Bed';
  if (lower.includes('kitchen') || lower.includes('dining')) return 'ChefHat';
  if (lower.includes('bath') || lower.includes('toilet') || lower.includes('laundry') || lower.includes('vanity')) return 'Droplets';
  if (lower.includes('wardrobe') || lower.includes('closet') || lower.includes('storage')) return 'Package';
  if (lower.includes('study') || lower.includes('office')) return 'Briefcase';
  if (lower.includes('entrance') || lower.includes('corridor') || lower.includes('foyer')) return 'Home';
  if (lower.includes('pooja') || lower.includes('custom')) return 'Sparkles';
  if (lower.includes('floor') || lower.includes('balcony') || lower.includes('terrace') || lower.includes('outdoor') || lower.includes('basement') || lower.includes('garage')) return 'Grid';
  return 'Sofa';
}
