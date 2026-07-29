// CampusConnect - Data Store
// Cognifyz Full Stack Development Internship - Task 6
//
// Every route in server.js talks to the data through this module only.
// Underneath, it uses real Mongoose models when MongoDB is connected, and
// falls back to simple in-memory arrays when it isn't (see db.js). Either
// way, callers get back plain objects with a string `id` field - they never
// need to know or care which storage backend is actually active.

const { isDbConnected } = require('./db');
const LostFoundItem = require('./models/LostFoundItem');
const Event = require('./models/Event');
const User = require('./models/User');

// ---------- In-memory fallback state ----------
let memoryLostFound = [];
let memoryEvents = [];
let memoryUsers = [];
let nextItemId = 1;
let nextEventId = 1;
let nextUserId = 1;

function seedMemoryData() {
  memoryLostFound = [
    {
      id: String(nextItemId++),
      type: 'lost',
      itemName: 'Blue Water Bottle',
      description: 'Steel bottle with a dented cap, left near the library steps.',
      location: 'Main Library',
      contact: 'priya.k@campus.edu',
      createdBy: null
    },
    {
      id: String(nextItemId++),
      type: 'found',
      itemName: 'Student ID Card',
      description: 'Found near the cafeteria entrance.',
      location: 'Cafeteria',
      contact: 'security@campus.edu',
      createdBy: null
    }
  ];

  memoryEvents = [
    {
      id: String(nextEventId++),
      title: 'Annual Tech Fest',
      date: '2026-08-15',
      location: 'Main Auditorium',
      description: 'A day of tech talks, project showcases, and workshops.',
      createdBy: null
    }
  ];
}

function lostFoundDocToPlain(doc) {
  return {
    id: doc._id.toString(),
    type: doc.type,
    itemName: doc.itemName,
    description: doc.description || '',
    location: doc.location,
    contact: doc.contact,
    createdBy: doc.createdBy ? doc.createdBy.toString() : null
  };
}

function eventDocToPlain(doc) {
  return {
    id: doc._id.toString(),
    title: doc.title,
    date: doc.date,
    location: doc.location,
    description: doc.description || '',
    createdBy: doc.createdBy ? doc.createdBy.toString() : null
  };
}

// ---------- Seeding ----------
// Runs once at startup. In Mongo mode, only seeds if the collections are
// empty, so restarting the server doesn't keep re-inserting demo data.
async function seedIfEmpty() {
  if (isDbConnected()) {
    const lostFoundCount = await LostFoundItem.countDocuments();
    if (lostFoundCount === 0) {
      await LostFoundItem.create([
        {
          type: 'lost',
          itemName: 'Blue Water Bottle',
          description: 'Steel bottle with a dented cap, left near the library steps.',
          location: 'Main Library',
          contact: 'priya.k@campus.edu'
        },
        {
          type: 'found',
          itemName: 'Student ID Card',
          description: 'Found near the cafeteria entrance.',
          location: 'Cafeteria',
          contact: 'security@campus.edu'
        }
      ]);
    }

    const eventCount = await Event.countDocuments();
    if (eventCount === 0) {
      await Event.create([
        {
          title: 'Annual Tech Fest',
          date: '2026-08-15',
          location: 'Main Auditorium',
          description: 'A day of tech talks, project showcases, and workshops.'
        }
      ]);
    }
  } else {
    seedMemoryData();
  }
}

// ============================================================
// Lost & Found
// ============================================================
const lostFound = {
  async getAll() {
    if (isDbConnected()) {
      const docs = await LostFoundItem.find().sort({ createdAt: -1 });
      return docs.map(lostFoundDocToPlain);
    }
    return [...memoryLostFound].reverse();
  },

  async getById(id) {
    if (isDbConnected()) {
      if (!id.match(/^[0-9a-fA-F]{24}$/)) return null; // not a valid ObjectId
      const doc = await LostFoundItem.findById(id);
      return doc ? lostFoundDocToPlain(doc) : null;
    }
    return memoryLostFound.find(i => i.id === id) || null;
  },

  async findDuplicate(type, itemName, location, excludeId) {
    const name = itemName.trim().toLowerCase();
    const loc = location.trim().toLowerCase();

    if (isDbConnected()) {
      const query = {
        type,
        itemName: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'),
        location: new RegExp('^' + loc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i')
      };
      if (excludeId) query._id = { $ne: excludeId };
      const doc = await LostFoundItem.findOne(query);
      return !!doc;
    }

    return memoryLostFound.some(existing =>
      existing.id !== excludeId &&
      existing.type === type &&
      existing.itemName.trim().toLowerCase() === name &&
      existing.location.trim().toLowerCase() === loc
    );
  },

  async create(data) {
    if (isDbConnected()) {
      const doc = await LostFoundItem.create(data);
      return lostFoundDocToPlain(doc);
    }
    const newItem = { id: String(nextItemId++), ...data };
    memoryLostFound.push(newItem);
    return newItem;
  },

  async update(id, data) {
    if (isDbConnected()) {
      if (!id.match(/^[0-9a-fA-F]{24}$/)) return null;
      const doc = await LostFoundItem.findByIdAndUpdate(id, data, { new: true, runValidators: true });
      return doc ? lostFoundDocToPlain(doc) : null;
    }
    const item = memoryLostFound.find(i => i.id === id);
    if (!item) return null;
    Object.assign(item, data);
    return item;
  },

  async delete(id) {
    if (isDbConnected()) {
      if (!id.match(/^[0-9a-fA-F]{24}$/)) return false;
      const doc = await LostFoundItem.findByIdAndDelete(id);
      return !!doc;
    }
    const before = memoryLostFound.length;
    memoryLostFound = memoryLostFound.filter(i => i.id !== id);
    return memoryLostFound.length < before;
  }
};

// ============================================================
// Events
// ============================================================
const eventsStore = {
  async getAll() {
    if (isDbConnected()) {
      const docs = await Event.find().sort({ createdAt: -1 });
      return docs.map(eventDocToPlain);
    }
    return [...memoryEvents].reverse();
  },

  async getById(id) {
    if (isDbConnected()) {
      if (!id.match(/^[0-9a-fA-F]{24}$/)) return null;
      const doc = await Event.findById(id);
      return doc ? eventDocToPlain(doc) : null;
    }
    return memoryEvents.find(e => e.id === id) || null;
  },

  async create(data) {
    if (isDbConnected()) {
      const doc = await Event.create(data);
      return eventDocToPlain(doc);
    }
    const newEvent = { id: String(nextEventId++), ...data };
    memoryEvents.push(newEvent);
    return newEvent;
  },

  async update(id, data) {
    if (isDbConnected()) {
      if (!id.match(/^[0-9a-fA-F]{24}$/)) return null;
      const doc = await Event.findByIdAndUpdate(id, data, { new: true, runValidators: true });
      return doc ? eventDocToPlain(doc) : null;
    }
    const ev = memoryEvents.find(e => e.id === id);
    if (!ev) return null;
    Object.assign(ev, data);
    return ev;
  },

  async delete(id) {
    if (isDbConnected()) {
      if (!id.match(/^[0-9a-fA-F]{24}$/)) return false;
      const doc = await Event.findByIdAndDelete(id);
      return !!doc;
    }
    const before = memoryEvents.length;
    memoryEvents = memoryEvents.filter(e => e.id !== id);
    return memoryEvents.length < before;
  },

  // Task 8: used by the background scheduler (jobs/scheduler.js) to
  // periodically archive events whose date has already passed. Returns
  // how many were removed, so the caller can log/skip accordingly.
  async deleteExpired() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().slice(0, 10); // YYYY-MM-DD

    if (isDbConnected()) {
      const result = await Event.deleteMany({ date: { $lt: todayStr } });
      return result.deletedCount || 0;
    }

    const before = memoryEvents.length;
    memoryEvents = memoryEvents.filter(e => e.date >= todayStr);
    return before - memoryEvents.length;
  }
};

// ============================================================
// Users (Task 6 - authentication)
// ============================================================
const users = {
  async findByEmail(email) {
    const normalized = email.trim().toLowerCase();
    if (isDbConnected()) {
      const doc = await User.findOne({ email: normalized });
      return doc ? { id: doc._id.toString(), name: doc.name, email: doc.email, passwordHash: doc.passwordHash } : null;
    }
    return memoryUsers.find(u => u.email === normalized) || null;
  },

  async findById(id) {
    if (isDbConnected()) {
      if (!id.match(/^[0-9a-fA-F]{24}$/)) return null;
      const doc = await User.findById(id);
      return doc ? { id: doc._id.toString(), name: doc.name, email: doc.email } : null;
    }
    return memoryUsers.find(u => u.id === id) || null;
  },

  async create({ name, email, passwordHash }) {
    const normalized = email.trim().toLowerCase();
    if (isDbConnected()) {
      const doc = await User.create({ name: name.trim(), email: normalized, passwordHash });
      return { id: doc._id.toString(), name: doc.name, email: doc.email };
    }
    const newUser = { id: String(nextUserId++), name: name.trim(), email: normalized, passwordHash };
    memoryUsers.push(newUser);
    return { id: newUser.id, name: newUser.name, email: newUser.email };
  }
};

module.exports = { seedIfEmpty, lostFound, events: eventsStore, users };
