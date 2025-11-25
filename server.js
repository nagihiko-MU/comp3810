const express = require('express');
const session = require('express-session');
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config();

const User = require('./models/user');
const Event = require('./models/event');

const app = express();

// Connect MongoDB
mongoose.connect(process.env.MONGODB_URI);

// View engine & static files
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

// Form parsing
app.use(express.urlencoded({ extended: true }));

// Session
app.use(session({
  secret: 'eventhub-secret',
  resave: false,
  saveUninitialized: false
}));

// Inject current user
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user;
  next();
});

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  next();
}

// Routes-------------------------------------

app.get('/', (req, res) => {
  res.redirect('/login');
});

// Login page
app.get('/login', (req, res) => {
  res.render('auth/login', { error: null });
});

// Login submit
app.post('/login', async (req, res) => {
  const { username, password } = req.body;

  const user = await User.findOne({ username, password });

  if (!user) {
    return res.render('auth/login', { error: 'Invalid username or password' });
  }

  req.session.user = { _id: user._id, username: user.username, role: user.role };
  res.redirect('/home');
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

// Display register page
app.get('/register', (req, res) => {
  res.render('auth/register', { error: null });
});

// Handle register form submission
app.post('/register', async (req, res) => {
  const { username, password } = req.body;

  // Validate empty fields
  if (!username || !password) {
    return res.render('auth/register', { error: 'Please fill in all fields.' });
  }

  // Check if username already exists
  const exist = await User.findOne({ username });
  if (exist) {
    return res.render('auth/register', { error: 'Username already exists.' });
  }

  // Create new user with default role "student"
  const user = await User.create({
    username,
    password,
    role: 'student'
  });

 return res.send(`
  <script>
    alert('Registration successful! Please login now.');
    window.location.href = '/login';
  </script>
`);


});

// Home page (M17)
app.get('/home', requireLogin, async (req, res) => {
  try {
    // Get up to 6 upcoming events, sorted by dateTime
    const upcomingEvents = await Event.find().sort({ dateTime: 1 }).limit(6);

    // First 3 events -> used as banner cards
    const banners = upcomingEvents.slice(0, 3).map(ev => ({
      title: ev.title,
      // show location + datetime as subtitle
      subtitle: `${ev.location} · ${ev.dateTime.toLocaleString()}`
    }));

    // Next 3 events -> used as "recommended" cards
    const recommendedEvents = upcomingEvents.slice(3, 6).map(ev => ({
      title: ev.title,
      time: ev.dateTime.toLocaleString(),
      location: ev.location
    }));

    // Simple dynamic announcements based on real data
    const announcements = [];

    if (upcomingEvents.length === 0) {
      announcements.push('No upcoming events yet. Please check again later.');
    } else {
      announcements.push(`Total upcoming events: ${upcomingEvents.length}.`);

      const nextEvent = upcomingEvents[0];
      announcements.push(
        `Next event: ${nextEvent.title} at ${nextEvent.location} on ${nextEvent.dateTime.toLocaleString()}.`
      );
    }

    res.render('home', {
      banners,
      recommendedEvents,
      announcements
    });
  } catch (err) {
    console.error('Error loading home page:', err);
    // fallback if error happens
    res.render('home', {
      banners: [],
      recommendedEvents: [],
      announcements: ['Failed to load events. Please try again later.']
    });
  }
});

// Events list page (M18 + M19)
app.get('/events', requireLogin, async (req, res) => {
  const { q, tag } = req.query;
  const filter = {};

  if (q) filter.title = { $regex: q, $options: 'i' };

  if (tag && tag !== 'all') filter.tags = tag;

  if (!req.session.searchHistory) {
    req.session.searchHistory = [];
  }
  if (q && q.trim() !== '') {
    req.session.searchHistory = req.session.searchHistory.filter(item => item !== q);
    req.session.searchHistory.unshift(q);
    req.session.searchHistory = req.session.searchHistory.slice(0, 5);
  }

  const hotTagsAgg = await Event.aggregate([
    { $unwind: "$tags" },
    { $group: { _id: "$tags", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 5 }
  ]);
  const hotTags = hotTagsAgg.map(t => t._id);

  const events = await Event.find(filter).sort({ dateTime: 1 });

  res.render('events/list', {
    events,
    query: { q: q || "", tag: tag || "all" },
    searchHistory: req.session.searchHistory,
    hotTags
  });
});


// Show full information of a single event
app.get('/events/:id', requireLogin, async (req, res) => {
  const eventId = req.params.id;

  try {
    // Find event by ID and populate creator info (if any)
    const event = await Event.findById(eventId).populate('createdBy');

    // If no event found, show a simple message (you can make a nicer 404 later)
    if (!event) {
      return res.status(404).render('info', { message: 'Event not found.' });
    }

    res.render('events/details', { event });
  } catch (err) {
    console.error('Error loading event details:', err);
    return res.status(500).render('info', { message: 'Failed to load event details.' });
  }
});


// START SERVER
app.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`);
});

