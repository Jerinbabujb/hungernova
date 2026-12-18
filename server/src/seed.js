// Demo data around Hemet, California (pilot city). All listings are SAMPLE data.
const db = require('./db');
const { hash } = require('./auth');

const H = { lat: 33.7475, lng: -116.972 }; // Hemet, CA
const at = (days, hours = 0) => new Date(Date.now() + days * 864e5 + hours * 36e5).toISOString();
const off = (dLat, dLng) => ({ lat: +(H.lat + dLat).toFixed(5), lng: +(H.lng + dLng).toFixed(5) });

function seed() {
  db.reset();
  const pw = hash('demo123');
  const U = (email, name, roles, extra = {}) => db.insert('users', { email, name, roles, passwordHash: pw, verified: true, phone: '(951) 555-01' + String(db.all('users').length).padStart(2, '0'), city: 'Hemet', zip: '92543', volunteerHours: 0, ...off((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.05), ...extra });
  const admin = U('admin@hungernova.org', 'Alex Admin', ['admin']);
  const center = U('center@hungernova.org', 'Maria Lopez', ['center_manager'], { orgName: 'Hemet Valley Community Pantry' });
  const org = U('org@hungernova.org', 'Grace Kim', ['organization'], { orgName: 'Valley Hope Nonprofit' });
  const biz = U('business@hungernova.org', 'Sam Patel', ['business', 'donor'], { orgName: 'FreshMart Grocery (sample)' });
  const donor = U('donor@hungernova.org', 'Dana Donor', ['donor', 'buyer']);
  const driver = U('driver@hungernova.org', 'Diego Driver', ['driver', 'volunteer'], { volunteerHours: 14, availability: 'Weekday evenings, Saturdays', serviceArea: 'Hemet, San Jacinto' });
  const vol = U('volunteer@hungernova.org', 'Vera Volunteer', ['volunteer'], { volunteerHours: 22, preferredTasks: ['food packing', 'clothing sorting'] });
  const rec = U('recipient@hungernova.org', 'Rosa Recipient', ['recipient', 'buyer']);
  const counselor = U('counselor@hungernova.org', 'Chris Counselor', ['recovery_counselor'], { orgName: 'Valley Recovery Outreach (sample)' });
  U('pending@hungernova.org', 'Pat Pending', ['business'], { verified: false, orgName: 'Corner Café (awaiting verification)' });

  const C = (name, type, d, extra) => db.insert('centers', { name, type, ...off(...d), city: 'Hemet', zip: '92543', verified: true, managerId: center.id, availability: 'open', inventory: [], ...extra });
  const pantry = C('Hemet Valley Community Pantry', 'food_bank', [0.004, 0.006], {
    address: '100 E Florida Ave, Hemet, CA', phone: '(951) 555-0101', hours: 'Mon–Fri 9am–4pm, Sat 9am–12pm', foodTypes: ['groceries', 'produce', 'canned', 'dairy'], accepts: ['food', 'clothing'], capacity: '2,000 lbs dry, 400 lbs cold', description: 'Groceries for any household in need. Bring ID if you have one; nobody is turned away.',
    inventory: [{ id: 'i1', item: 'Rice (lbs)', category: 'food', quantity: 320, unit: 'lbs', expiry: at(200) }, { id: 'i2', item: 'Canned beans', category: 'food', quantity: 140, unit: 'cans', expiry: at(300) }, { id: 'i3', item: 'Fresh apples', category: 'food', quantity: 8, unit: 'boxes', expiry: at(5) }, { id: 'i4', item: 'Milk (gallons)', category: 'food', quantity: 24, unit: 'gal', expiry: at(6) }],
  });
  const kitchen = C('St. Mark Free Meal Kitchen', 'free_meal', [-0.006, -0.01], { address: '220 N Harvard St, Hemet, CA', phone: '(951) 555-0102', hours: 'Daily hot lunch 11:30am–1pm', foodTypes: ['hot meals', 'vegetarian option'], description: 'Free hot lunch every day. No sign-up needed.' });
  const fridge = C('Downtown Community Fridge', 'community_fridge', [0.001, -0.002], { address: '150 S State St, Hemet, CA', hours: '24/7', foodTypes: ['produce', 'sandwiches', 'dairy'], description: 'Take what you need, leave what you can.', availability: 'stocked' });
  const shelter = C('Harbor Light Family Shelter', 'shelter', [0.012, 0.018], { address: '45 Kirby St, Hemet, CA', phone: '(951) 555-0104', hours: 'Check-in 5pm–8pm', foodTypes: ['dinner', 'breakfast'], accepts: ['clothing', 'bedding', 'toiletries'], description: 'Emergency beds and meals for families.' });
  const hub = C('HungerNova Collection Center — West Hemet', 'collection_center', [-0.01, -0.03], { address: '2600 W Florida Ave, Hemet, CA', phone: '(951) 555-0105', hours: 'Drop-off Tue–Sat 10am–6pm', accepts: ['food', 'clothing', 'furniture', 'electronics', 'home', 'education'], capacity: 'Warehouse 6,000 sq ft', description: 'Drop off donations of food and goods. Large-item pickups can be scheduled.' });
  const sj = C('San Jacinto Food Share', 'food_bank', [0.036, 0.014], { address: '300 S Santa Fe Ave, San Jacinto, CA', city: 'San Jacinto', zip: '92583', hours: 'Wed & Fri 10am–2pm', foodTypes: ['groceries', 'baby food', 'halal options'] });
  C('Valle Vista Church Pantry', 'food_bank', [0.002, 0.05], { address: '43800 E Florida Ave, Hemet, CA', hours: 'Thu 3pm–6pm', foodTypes: ['groceries', 'bread'] });
  C('East Valley Distribution Hub', 'distribution_hub', [-0.02, 0.03], { address: '1200 S Lyon Ave, Hemet, CA', hours: 'By appointment', accepts: ['food'], capacity: 'Cold storage 1,200 cu ft' });

  db.insert('distributions', { title: 'Drive-Thru Grocery Distribution', description: 'Free boxes of produce, rice and protein. Stay in your car; volunteers load your trunk.', centerId: pantry.id, address: pantry.address, lat: pantry.lat, lng: pantry.lng, startsAt: at(1, 2), endsAt: at(1, 5), foodTypes: ['produce', 'rice', 'protein'], capacity: 250, driveThru: true, requirements: 'None. ID optional.', organizerId: center.id, registrations: [], volunteersNeeded: 12 });
  db.insert('distributions', { title: 'Saturday Farmers’ Surplus Giveaway', description: 'Fresh fruits and vegetables rescued from local farms.', address: 'Hemet Public Library parking lot, 300 E Latham Ave', ...off(-0.003, 0.004), startsAt: at(3, 1), endsAt: at(3, 4), foodTypes: ['produce'], capacity: 150, driveThru: false, organizerId: org.id, registrations: [], volunteersNeeded: 8 });
  db.insert('distributions', { title: 'Senior & Family Food Boxes', description: 'Pre-packed boxes for seniors 60+ and families with children.', centerId: sj.id, address: sj.address, lat: sj.lat, lng: sj.lng, startsAt: at(5, 3), endsAt: at(5, 6), foodTypes: ['groceries', 'baby food'], capacity: 120, organizerId: center.id, registrations: [], volunteersNeeded: 6 });
  db.insert('distributions', { title: 'Back-to-School Meal Kits', description: 'Weekend meal kits for students and their families.', address: 'West Valley High School, 3401 Mustang Way', ...off(-0.008, -0.045), startsAt: at(8, 2), endsAt: at(8, 4), foodTypes: ['meal kits', 'snacks'], capacity: 300, organizerId: org.id, registrations: [], volunteersNeeded: 10 });

  const F = (o) => db.insert('foodDonations', { donorId: biz.id, donorName: biz.orgName, status: 'available', claimedBy: null, safetyConfirmed: true, ...o });
  const fd1 = F({ title: 'Surplus bakery bread & pastries', foodType: 'bakery', items: 'Sourdough loaves, bagels, muffins', quantity: 60, unit: 'items', servings: 60, allergens: ['wheat', 'eggs', 'milk'], expiry: at(1, 6), storage: 'room temperature', pickupStart: at(0, 3), pickupEnd: at(0, 6), address: '1801 W Florida Ave, Hemet', ...off(-0.002, -0.02), deliveryMethod: 'pickup', centerId: pantry.id });
  F({ title: 'Prepared trays: chicken & rice', foodType: 'prepared meals', items: '12 hotel pans', quantity: 12, unit: 'trays', servings: 120, allergens: ['soy'], expiry: at(0, 20), storage: 'refrigerated (≤41°F)', pickupStart: at(0, 1), pickupEnd: at(0, 4), address: '900 N San Jacinto St, Hemet', ...off(0.009, 0.002), deliveryMethod: 'pickup', centerId: kitchen.id, donorName: 'Golden Spoon Restaurant (sample)' });
  F({ title: 'Farm produce: oranges & squash', foodType: 'produce', items: 'Navel oranges, butternut squash', quantity: 400, unit: 'lbs', servings: 800, allergens: [], expiry: at(9), storage: 'cool & dry', address: 'Valle Vista farm stand', ...off(0.004, 0.06), deliveryMethod: 'dropoff', centerId: hub.id, donorName: 'Sunrise Family Farm (sample)' });
  F({ title: 'Pantry staples: flour, rice, pasta', foodType: 'pantry staples', items: '25lb flour x4, rice 50lb, pasta 40 boxes', quantity: 190, unit: 'lbs', servings: 600, allergens: ['wheat'], expiry: at(180), storage: 'dry', address: '', deliveryMethod: 'dropoff', centerId: hub.id, donorId: donor.id, donorName: 'Dana Donor' });

  const G = (o) => db.insert('goods', { donorId: donor.id, donorName: 'Dana Donor', ownershipDeclared: true, status: 'approved', receiptNo: 'HN-' + Math.random().toString(36).slice(2, 8).toUpperCase(), history: [{ at: at(-2), status: 'approved', note: 'Seed data' }], quantity: 1, ...o });
  G({ category: 'clothing', subcategory: 'coats', title: 'Kids winter coats (5)', description: 'Warm puffer coats, washed.', condition: 'gently_used', sizes: 'Kids 6, 8, 10', season: 'winter', quantity: 5, disposition: 'direct_to_people', cleanConfirmed: true });
  G({ category: 'clothing', subcategory: 'uniforms', title: 'School uniform polos — new', description: 'Navy and white polos, tags on.', condition: 'new', sizes: 'Youth S, M, L', quantity: 30, disposition: 'direct_to_people', donorId: biz.id, donorName: biz.orgName, cleanConfirmed: true });
  G({ category: 'clothing', subcategory: 'shoes', title: "Men's work boots", description: 'Steel toe, lightly worn.', condition: 'gently_used', sizes: 'Men 10, 11', quantity: 2, disposition: 'direct_to_people', cleanConfirmed: true });
  G({ category: 'furniture', subcategory: 'beds', title: 'Twin bed frame + mattress', description: 'Metal frame, mattress in protector, no stains.', condition: 'gently_used', dimensions: '39" x 75"', transport: 'Needs van, 2 people', disposition: 'direct_to_people', deliveryMethod: 'pickup', ...off(0.006, -0.012), address: '410 E Devonshire Ave, Hemet' });
  G({ category: 'furniture', subcategory: 'tables', title: 'Kitchen table with 4 chairs', description: 'Solid wood, a few scratches.', condition: 'used_fair', dimensions: '48" round', faults: 'Minor surface scratches', disposition: 'direct_to_people' });
  G({ category: 'electronics', subcategory: 'laptops', title: 'Dell laptop (2021) — wiped', description: 'Factory reset, charger included. Good for school.', condition: 'gently_used', estimatedValue: 180, dataWiped: true, disposition: 'direct_to_people' });
  G({ category: 'home', subcategory: 'kitchenware', title: 'Pots, pans & dish set', description: 'Complete starter kitchen box.', condition: 'gently_used', disposition: 'direct_to_people' });
  G({ category: 'education', subcategory: 'school supplies', title: 'Backpacks with supplies (20)', description: 'Notebooks, pencils, crayons inside.', condition: 'new', quantity: 20, disposition: 'direct_to_people', donorId: biz.id, donorName: biz.orgName });
  const vintage = G({ category: 'furniture', subcategory: 'collectible', title: 'Mid-century walnut dresser', description: 'Collectible piece donated for resale.', condition: 'gently_used', estimatedValue: 450, disposition: 'auction_resale', status: 'listed_for_auction' });
  G({ category: 'electronics', title: 'Old tablet (needs review)', description: 'Screen works, battery weak.', condition: 'used_fair', dataWiped: true, status: 'pending_review', disposition: 'collection_center', faults: 'Weak battery', donorId: rec.id, donorName: 'Rosa Recipient' });

  db.insert('needs', { title: 'Winter coats for children', category: 'clothing', sizes: 'Kids 4, 6, 8, 10', quantity: 40, season: 'winter', description: 'Families at the shelter need warm coats.', requesterId: org.id, requesterName: org.orgName, status: 'open', pledged: 5, urgency: 'high', centerId: shelter.id });
  db.insert('needs', { title: 'School uniforms (navy polo)', category: 'clothing', sizes: 'Youth S, M', quantity: 60, requesterId: org.id, requesterName: org.orgName, status: 'open', pledged: 0, urgency: 'normal' });
  db.insert('needs', { title: 'Twin beds for 3 families moving out of shelter', category: 'furniture', quantity: 3, requesterId: center.id, requesterName: 'Harbor Light Family Shelter', status: 'open', pledged: 0, urgency: 'high' });
  db.insert('needs', { title: 'Laptops for job-seekers class', category: 'electronics', quantity: 8, requesterId: org.id, requesterName: org.orgName, status: 'open', pledged: 1 });

  db.insert('barterListings', { offer: 'Baby stroller (good condition)', want: 'Toddler car seat or kids shoes size 9', category: 'baby', description: 'Folding stroller, washed.', condition: 'gently_used', city: 'Hemet', userId: rec.id, userName: 'Rosa Recipient', verifiedUser: true, status: 'active' });
  db.insert('barterListings', { offer: 'Lawn mowing / yard work (2 hours)', want: 'Small microwave', category: 'service', city: 'Hemet', userId: vol.id, userName: 'Vera Volunteer', verifiedUser: true, status: 'active' });
  db.insert('barterListings', { offer: 'Box of children’s books', want: 'Twin bedding set', category: 'education', condition: 'gently_used', city: 'San Jacinto', userId: donor.id, userName: 'Dana Donor', verifiedUser: true, status: 'active' });

  db.insert('auctions', { title: 'Mid-century walnut dresser', description: vintage.description, category: 'furniture', goodsId: vintage.id, condition: 'gently_used', conditionReport: 'Original hardware, light wear on top.', openingBid: 75, increment: 5, reservePrice: 100, closesAt: at(4), mode: 'auction', fulfillment: 'pickup', donorAuthorized: true, status: 'live', listedBy: admin.id, purpose: 'Funds about 150 meals at the Hemet pantry.', terms: 'Pickup within 7 days at West Hemet Collection Center. All sales final unless item is not as described.' });
  db.insert('auctions', { title: 'Signed local artist print', description: 'Framed desert landscape print donated by the artist.', category: 'art', condition: 'new', openingBid: 40, increment: 5, closesAt: at(2, 5), mode: 'auction', fulfillment: 'pickup_or_shipping', donorAuthorized: true, status: 'live', listedBy: admin.id, purpose: 'Supports winter coat drive.' });
  db.insert('auctions', { title: 'New espresso machine (boxed)', description: 'Corporate in-kind donation, unopened.', category: 'home', condition: 'new', mode: 'fixed', fixedPrice: 120, openingBid: 0, donorAuthorized: true, status: 'live', fulfillment: 'pickup', listedBy: admin.id, purpose: 'General hunger-relief fund.' });

  const camp1 = db.insert('campaigns', { title: 'Feed 500 Hemet Families This Winter', story: 'Winter is the hardest season for many families in the Hemet valley. Every $25 provides a grocery box for a family of four. Funds buy protein, produce and staples that donors rarely give.', category: 'emergency food', goal: 15000, deadline: at(40), city: 'Hemet', organizerId: org.id, organizerName: org.orgName, status: 'active', useOfFunds: '85% food purchases, 10% transport & cold storage, 5% processing fees.', verificationDocs: 'EIN letter on file', updates: [{ at: at(-3), text: 'We delivered our first 60 boxes this week. Thank you!' }], restricted: true, image: 'food' });
  const camp2 = db.insert('campaigns', { title: 'Warm Coats for Kids Drive', story: 'Help us buy new coats in the sizes that are always missing from donations.', category: 'clothing drive', goal: 4000, deadline: at(20), city: 'Hemet', organizerId: org.id, organizerName: org.orgName, status: 'active', useOfFunds: 'New coats in sizes 4–14.', verificationDocs: 'EIN letter on file', updates: [], restricted: true, image: 'clothing' });
  db.insert('campaigns', { title: 'Furniture for Families Leaving Shelter', story: 'Beds, tables and kitchen basics for families moving into permanent housing.', category: 'furniture', goal: 6000, deadline: at(60), city: 'Hemet', organizerId: center.id, organizerName: 'Harbor Light Family Shelter', status: 'active', useOfFunds: 'Truck rental, mattresses, basic furniture.', verificationDocs: 'Partner agreement', updates: [], restricted: true, image: 'home' });
  db.insert('campaigns', { title: 'URGENT!! Guaranteed returns food fund', story: 'Send via crypto wire for guaranteed results', goal: 90000, organizerId: donor.id, organizerName: 'Unknown', status: 'pending_review', updates: [] });
  [[camp1, 50, donor], [camp1, 250, biz], [camp1, 25, rec], [camp2, 100, donor], [camp1, 1200, biz], [camp2, 40, vol]].forEach(([c, amount, u], i) =>
    db.insert('donations', { userId: u.id, donorName: u.name, email: u.email, amount, campaignId: c.id, fund: 'restricted_campaign', recurring: i === 0 ? 'monthly' : 'once', status: 'succeeded', paymentRef: 'demo_seed' + i, receiptNo: 'RCPT-SEED' + i, anonymous: i === 2 }));
  db.insert('donations', { userId: donor.id, donorName: donor.name, amount: 75, fund: 'general', status: 'succeeded', paymentRef: 'demo_seedg', receiptNo: 'RCPT-SEEDG' });

  db.insert('tasks', { kind: 'food_pickup', title: `Pick up: ${fd1.title}`, pickup: { address: fd1.address, lat: fd1.lat, lng: fd1.lng }, dropoff: { centerId: pantry.id, name: pantry.name, address: pantry.address, lat: pantry.lat, lng: pantry.lng }, refType: 'foodDonation', refId: fd1.id, special: 'Room temp. Allergens: wheat, eggs, milk.', priority: 'high', status: 'open', assigneeId: null, timeline: [{ at: at(0), status: 'open' }] });
  db.insert('tasks', { kind: 'goods_pickup', title: 'Pick up furniture: Twin bed frame + mattress', pickup: { address: '410 E Devonshire Ave, Hemet', ...off(0.006, -0.012) }, dropoff: { centerId: hub.id, name: hub.name, address: hub.address, lat: hub.lat, lng: hub.lng }, special: 'LARGE ITEM: 2 people + van/truck, straps and blankets.', priority: 'normal', status: 'assigned', assigneeId: driver.id, timeline: [{ at: at(-0.1), status: 'open' }, { at: at(0), status: 'assigned' }] });
  db.insert('tasks', { kind: 'food_delivery', title: 'Deliver grocery box to senior (household of 2)', pickup: { centerId: pantry.id, name: pantry.name, address: pantry.address, lat: pantry.lat, lng: pantry.lng }, dropoff: { address: '700 block S Buena Vista St, Hemet', ...off(-0.009, 0.008) }, special: 'Senior, ring bell and wait. Keep milk cold.', priority: 'high', status: 'open', assigneeId: null, timeline: [{ at: at(0), status: 'open' }] });

  const S = (title, task, c, d, h, len, slots) => db.insert('shifts', { title, task, centerId: c.id, address: c.address, lat: c.lat, lng: c.lng, startsAt: at(d, h), endsAt: at(d, h + len), slots, signups: [], createdBy: center.id, training: 'Short orientation on arrival (15 min).', safety: 'Closed-toe shoes. Lift with your legs. Gloves provided. Report any food-safety concern to the shift lead.' });
  S('Food packing — grocery boxes', 'food packing', pantry, 1, 0, 3, 10);
  S('Clothing sorting & sizing', 'clothing sorting', hub, 2, 1, 3, 8);
  S('Drive-thru distribution crew', 'distribution', pantry, 1, 2, 3, 12);
  S('Furniture pickup team (truck)', 'furniture pickup', hub, 4, 0, 4, 4);
  S('Electronics intake & data-wipe check', 'electronics collection', hub, 6, 2, 3, 3);

  const R = (name, services, d, extra) => db.insert('recoveryPrograms', { name, services, ...off(...d), city: 'Hemet', languages: ['English', 'Spanish'], sample: true, ...extra });
  R('Valley Recovery Outpatient Clinic (sample)', ['outpatient', 'counseling', 'medication_assisted'], [0.005, 0.01], { address: '600 N State St, Hemet, CA', phone: '(951) 555-0201', hours: 'Mon–Sat 8am–7pm', payment: ['Medi-Cal', 'sliding scale', 'free'], cost: 'sliding scale', walkIn: true, description: 'Outpatient counseling and medication-assisted treatment for opioid and alcohol use.' });
  R('New Dawn Residential Program (sample)', ['residential', 'detox'], [-0.015, 0.025], { address: '25000 Stetson Ave, Hemet, CA', phone: '(951) 555-0202', hours: '24/7 intake line', payment: ['Medi-Cal', 'private insurance'], ages: '18+', description: 'Medically supervised detox and 30–90 day residential treatment.' });
  R('Hope Peer Support Groups (sample)', ['support_group', 'peer_support', 'family_support'], [0.0, -0.005], { address: 'Community Room, 150 S State St, Hemet', phone: '(951) 555-0203', hours: 'Groups Mon, Wed, Fri 7pm', payment: ['free'], cost: 'free', walkIn: true, description: 'Free peer-led recovery meetings, plus a family support group on Wednesdays.' });
  R('Teen & Young Adult Recovery Center (sample)', ['outpatient', 'counseling', 'youth'], [0.03, 0.012], { address: '200 E Main St, San Jacinto, CA', city: 'San Jacinto', phone: '(951) 555-0204', hours: 'Mon–Fri 10am–6pm', payment: ['free', 'Medi-Cal'], cost: 'free', ages: '13–25', description: 'Counseling for young people and their families.' });
  R('Sober Living Homes Network (sample)', ['sober_living', 'housing'], [-0.004, -0.02], { address: 'Multiple locations, Hemet', phone: '(951) 555-0205', payment: ['self-pay', 'sliding scale'], description: 'Structured, substance-free shared housing after treatment.' });

  // Past requests so the demand forecast has history
  for (let w = 1; w <= 8; w++) for (let i = 0; i < 3 + w % 3 + (8 - w); i++) {
    db.insert('foodRequests', { userId: rec.id, householdSize: 1 + ((w + i) % 5), urgency: i % 4 === 0 ? 'high' : 'normal', preference: i % 2 ? 'pickup' : 'delivery', status: 'fulfilled', zip: '92543', createdAt: at(-w * 7 + (i % 6)) });
  }
  db.insert('foodRequests', { userId: rec.id, householdSize: 4, dietaryNeeds: 'vegetarian', allergies: 'peanuts', urgency: 'high', preference: 'delivery', address: '700 block S Buena Vista St, Hemet', ...off(-0.009, 0.008), status: 'submitted', zip: '92543', children: 2 });
  db.insert('partners', { orgName: 'Inland Logistics Co. (sample)', type: 'corporate', contactName: 'Jordan Lee', contactEmail: 'jordan@example.com', interest: 'Truck + driver one Saturday a month', package: 'Silver', status: 'new' });
  db.insert('tickets', { subject: 'Missed pickup', message: 'Driver did not arrive for my bread donation pickup.', email: 'biz@example.com', status: 'open', routedTo: 'logistics' });
  db.insert('recoveryRequests', { forWhom: 'myself', helpType: 'outpatient', contact: '(951) 555-0999', contactMethod: 'text', bestTime: 'evenings', language: 'Spanish', firstName: 'Anonymous', status: 'new', confidential: true });
  db.flush();
  return { admin, center };
}

function seedIfEmpty() {
  db.load();
  if (!db.all('users').length) { seed(); console.log('  Seeded demo data (Hemet, CA).'); }
}

if (require.main === module) { seed(); console.log('Database reset with demo data.'); }
module.exports = { seed, seedIfEmpty };
