import { useState, useEffect } from 'react';
import './App.css';

const API_BASE = 'http://localhost:8000';

// API Service
const apiService = {
  async request(endpoint, options = {}) {
    const token = localStorage.getItem('token');
    const headers = {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` })
    };

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: { ...headers, ...options.headers }
    });

    const data = await response.json();
    
    if (!response.ok) {
      if (response.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.reload();
      }
      throw new Error(data.error || 'API Error');
    }
    
    return data;
  }
};

// Login Component
function LoginPage({ onLoginSuccess }) {
  const [email, setEmail] = useState('demo@example.com');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await apiService.request('/api.php?route=auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });

      localStorage.setItem('token', result.token);
      localStorage.setItem('user', JSON.stringify(result.user));
      onLoginSuccess(result.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h1>Support Ticket System</h1>
        <form onSubmit={handleSubmit} className="login-form">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input"
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input"
            required
          />
          {error && <div className="error">{error}</div>}
          <button type="submit" disabled={loading} className="btn btn-primary">
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}

// Ticket List Component
function TicketList({ onSelectTicket }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ status: '', priority: '', search: '' });
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  const loadTickets = async () => {
    setLoading(true);
    setError('');

    try {
      const query = new URLSearchParams({
        page,
        limit: 10,
        ...(filters.status && { status: filters.status }),
        ...(filters.priority && { priority: filters.priority }),
        ...(filters.search && { search: filters.search })
      });

      const result = await apiService.request(`/api.php?route=tickets&${query}`);
      setTickets(result.data);
      setPagination(result.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [page, filters]);

  const handleFilterChange = (key, value) => {
    setFilters({ ...filters, [key]: value });
    setPage(1);
  };

  return (
    <div className="section">
      <h2>Tickets</h2>
      
      <div className="filter-bar">
        <input
          type="text"
          placeholder="Search tickets..."
          value={filters.search}
          onChange={(e) => handleFilterChange('search', e.target.value)}
          className="search-input"
        />
        <select
          value={filters.status}
          onChange={(e) => handleFilterChange('status', e.target.value)}
          className="select"
        >
          <option value="">All Status</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="closed">Closed</option>
        </select>
        <select
          value={filters.priority}
          onChange={(e) => handleFilterChange('priority', e.target.value)}
          className="select"
        >
          <option value="">All Priority</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </div>

      {error && <div className="error">{error}</div>}
      {loading && <div className="loading">Loading...</div>}

      <div className="tickets-list">
        {tickets.map(ticket => (
          <div
            key={ticket.id}
            onClick={() => onSelectTicket(ticket.id)}
            className="ticket-item"
          >
            <div className="ticket-header">
              <h3>{ticket.title}</h3>
              <span className={`badge badge-${ticket.priority}`}>
                {ticket.priority}
              </span>
              <span className={`badge badge-${ticket.status}`}>
                {ticket.status}
              </span>
            </div>
            <p className="ticket-desc">{ticket.description.substring(0, 100)}...</p>
            <small className="meta">
              {new Date(ticket.created_at).toLocaleDateString()}
            </small>
          </div>
        ))}
      </div>

      {tickets.length === 0 && !loading && (
        <div className="empty">No tickets found</div>
      )}

      {pagination.pages > 1 && (
        <div className="pagination">
          {Array.from({ length: pagination.pages }, (_, i) => (
            <button
              key={i + 1}
              onClick={() => setPage(i + 1)}
              className={`page-btn ${page === i + 1 ? 'active' : ''}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Ticket Detail Component
function TicketDetail({ ticketId, onBack, onUpdate }) {
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');

  useEffect(() => {
    const loadTicket = async () => {
      setLoading(true);
      setError('');

      try {
        const result = await apiService.request(`/api.php?route=tickets/${ticketId}`);
        setTicket(result);
        setStatus(result.status);
        setPriority(result.priority);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadTicket();
  }, [ticketId]);

  const handleUpdate = async () => {
    setUpdating(true);
    setError('');

    try {
      await apiService.request(`/api.php?route=tickets/${ticketId}`, {
        method: 'PUT',
        body: JSON.stringify({ status, priority })
      });
      onUpdate();
      onBack();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (!ticket) return <div className="error">Ticket not found</div>;

  return (
    <div className="section">
      <button onClick={onBack} className="back-btn">← Back</button>
      
      <h2>{ticket.title}</h2>
      <p className="description">{ticket.description}</p>

      {error && <div className="error">{error}</div>}

      <div className="detail-grid">
        <div>
          <label className="label">Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="select">
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <div>
          <label className="label">Priority</label>
          <select value={priority} onChange={(e) => setPriority(e.target.value)} className="select">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
      </div>

      <div className="meta">
        Created: {new Date(ticket.created_at).toLocaleString()}
        {ticket.updated_at && ` | Updated: ${new Date(ticket.updated_at).toLocaleString()}`}
      </div>

      <button onClick={handleUpdate} disabled={updating} className="btn btn-success">
        {updating ? 'Updating...' : 'Update Ticket'}
      </button>
    </div>
  );
}

// Create Ticket Component
function CreateTicket({ onSuccess }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await apiService.request('/api.php?route=tickets', {
        method: 'POST',
        body: JSON.stringify({ title, description, priority })
      });
      setTitle('');
      setDescription('');
      setPriority('medium');
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="section">
      <h2>Create Ticket</h2>
      <form onSubmit={handleSubmit} className="form">
        <input
          type="text"
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input"
          required
        />
        <textarea
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="input textarea"
          required
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="select"
        >
          <option value="low">Low Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="high">High Priority</option>
        </select>
        {error && <div className="error">{error}</div>}
        <button type="submit" disabled={loading} className="btn btn-success">
          {loading ? 'Creating...' : 'Create Ticket'}
        </button>
      </form>
    </div>
  );
}

// Main App Component
export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  if (!user) {
    return <LoginPage onLoginSuccess={setUser} />;
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Support Ticket System</h1>
        <div className="user-info">
          <span>{user.name}</span>
          <button onClick={handleLogout} className="logout-btn">Logout</button>
        </div>
      </header>

      <main className="main">
        <aside className="sidebar">
          <button
            onClick={() => { setShowCreate(false); setSelectedTicket(null); }}
            className={`nav-btn ${selectedTicket === null && !showCreate ? 'active' : ''}`}
          >
            View Tickets
          </button>
          <button
            onClick={() => { setShowCreate(true); setSelectedTicket(null); }}
            className={`nav-btn ${showCreate ? 'active' : ''}`}
          >
            Create Ticket
          </button>
        </aside>

        <div className="content" key={refreshKey}>
          {selectedTicket ? (
            <TicketDetail
              ticketId={selectedTicket}
              onBack={() => setSelectedTicket(null)}
              onUpdate={() => setRefreshKey(k => k + 1)}
            />
          ) : showCreate ? (
            <CreateTicket onSuccess={() => {
              setShowCreate(false);
              setRefreshKey(k => k + 1);
            }} />
          ) : (
            <TicketList onSelectTicket={setSelectedTicket} />
          )}
        </div>
      </main>
    </div>
  );
}