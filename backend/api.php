<?php
// Enable CORS
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: GET, POST, PUT, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Database Configuration
define('DB_HOST', 'localhost');
define('DB_NAME', 'support_tickets_db');
define('DB_USER', 'root');
define('DB_PASS', '');
define('JWT_SECRET', 'your-secret-key-change-this');
define('TOKEN_EXPIRY', 24 * 60 * 60); // 24 hours

class Database {
    private $pdo;

    public function __construct() {
        try {
            $this->pdo = new PDO(
                "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME,
                DB_USER,
                DB_PASS,
                [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
            );
        } catch (PDOException $e) {
            http_response_code(500);
            die(json_encode(['error' => 'Database connection failed: ' . $e->getMessage()]));
        }
    }

    public function getConnection() {
        return $this->pdo;
    }
}

class AuthManager {
    private $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
    }

    public function login($email, $password) {
        $stmt = $this->pdo->prepare('SELECT id, email, name, password FROM users WHERE email = ?');
        $stmt->execute([$email]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user || !password_verify($password, $user['password'])) {
            return ['error' => 'Invalid credentials'];
        }

        // Generate token
        $token = bin2hex(random_bytes(32));
        $expiresAt = date('Y-m-d H:i:s', time() + TOKEN_EXPIRY);

        $stmt = $this->pdo->prepare('INSERT INTO auth_tokens (user_id, token, expires_at) VALUES (?, ?, ?)');
        $stmt->execute([$user['id'], $token, $expiresAt]);

        return [
            'token' => $token,
            'user' => [
                'id' => $user['id'],
                'email' => $user['email'],
                'name' => $user['name']
            ]
        ];
    }

    public function verifyToken($token) {
        $stmt = $this->pdo->prepare('
            SELECT u.id, u.email, u.name FROM auth_tokens t
            JOIN users u ON t.user_id = u.id
            WHERE t.token = ? AND t.expires_at > NOW()
        ');
        $stmt->execute([$token]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        return $user ?: null;
    }

    public function logout($token) {
        $stmt = $this->pdo->prepare('DELETE FROM auth_tokens WHERE token = ?');
        $stmt->execute([$token]);
        return true;
    }
}

class TicketManager {
    private $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
    }

    public function createTicket($userId, $title, $description, $priority = 'medium') {
        if (empty($title) || empty($description)) {
            return ['error' => 'Title and description are required'];
        }

        if (!in_array($priority, ['low', 'medium', 'high'])) {
            return ['error' => 'Invalid priority'];
        }

        $stmt = $this->pdo->prepare('
            INSERT INTO tickets (user_id, title, description, priority) 
            VALUES (?, ?, ?, ?)
        ');
        $stmt->execute([$userId, $title, $description, $priority]);

        return ['id' => $this->pdo->lastInsertId()];
    }

    public function getTickets($userId, $page = 1, $limit = 10, $filters = []) {
        // FIX 1: Ensure page and limit are positive integers
        $page = max(1, (int)$page);
        $limit = max(1, min(100, (int)$limit)); // Max 100 per page
        $offset = ($page - 1) * $limit;
        
        $query = 'SELECT id, title, description, status, priority, created_at, updated_at FROM tickets WHERE user_id = ?';
        $params = [$userId];

        if (!empty($filters['status'])) {
            $query .= ' AND status = ?';
            $params[] = $filters['status'];
        }

        if (!empty($filters['priority'])) {
            $query .= ' AND priority = ?';
            $params[] = $filters['priority'];
        }

        if (!empty($filters['search'])) {
            $query .= ' AND (title LIKE ? OR description LIKE ?)';
            $searchTerm = '%' . $filters['search'] . '%';
            $params[] = $searchTerm;
            $params[] = $searchTerm;
        }

        // Count total records
        $countQuery = str_replace('SELECT id, title, description, status, priority, created_at, updated_at', 'SELECT COUNT(*) as count', $query);
        $stmt = $this->pdo->prepare($countQuery);
        $stmt->execute($params);
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        $total = $result['count'] ?? 0;

        // Get paginated results
        // FIX 2: Do NOT use ? for LIMIT/OFFSET - use direct integers in query
        $query .= ' ORDER BY created_at DESC LIMIT ' . (int)$limit . ' OFFSET ' . (int)$offset;
        $stmt = $this->pdo->prepare($query);
        $stmt->execute($params);
        $tickets = $stmt->fetchAll(PDO::FETCH_ASSOC);

        return [
            'data' => $tickets,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => (int)$total,
                'pages' => ceil($total / $limit)
            ]
        ];
    }

    public function getTicket($userId, $ticketId) {
        $stmt = $this->pdo->prepare('
            SELECT id, title, description, status, priority, created_at, updated_at 
            FROM tickets WHERE id = ? AND user_id = ?
        ');
        $stmt->execute([(int)$ticketId, $userId]);
        $ticket = $stmt->fetch(PDO::FETCH_ASSOC);

        return $ticket ?: ['error' => 'Ticket not found'];
    }

    public function updateTicket($userId, $ticketId, $updates) {
        $validStatuses = ['open', 'in_progress', 'closed'];
        $validPriorities = ['low', 'medium', 'high'];

        $setClause = [];
        $params = [];

        if (isset($updates['status'])) {
            if (!in_array($updates['status'], $validStatuses)) {
                return ['error' => 'Invalid status'];
            }
            $setClause[] = 'status = ?';
            $params[] = $updates['status'];
        }

        if (isset($updates['priority'])) {
            if (!in_array($updates['priority'], $validPriorities)) {
                return ['error' => 'Invalid priority'];
            }
            $setClause[] = 'priority = ?';
            $params[] = $updates['priority'];
        }

        if (empty($setClause)) {
            return ['error' => 'No valid fields to update'];
        }

        $params[] = (int)$ticketId;
        $params[] = $userId;

        $stmt = $this->pdo->prepare('
            UPDATE tickets SET ' . implode(', ', $setClause) . ' 
            WHERE id = ? AND user_id = ?
        ');
        $result = $stmt->execute($params);

        return $result ? ['success' => true] : ['error' => 'Update failed'];
    }
}

// Request handler
function handleRequest() {
    $db = new Database();
    $pdo = $db->getConnection();
    $authManager = new AuthManager($pdo);
    $ticketManager = new TicketManager($pdo);

    $method = $_SERVER['REQUEST_METHOD'];
    $path = explode('/', trim($_GET['route'] ?? '', '/'));
    $input = json_decode(file_get_contents('php://input'), true);

    // Public routes
    if ($path[0] === 'auth' && $path[1] === 'login' && $method === 'POST') {
        $email = $input['email'] ?? '';
        $password = $input['password'] ?? '';
        
        if (empty($email) || empty($password)) {
            http_response_code(400);
            return ['error' => 'Email and password required'];
        }

        $result = $authManager->login($email, $password);
        if (isset($result['error'])) {
            http_response_code(401);
        }
        return $result;
    }

    // Protected routes
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    $token = str_replace('Bearer ', '', $authHeader);
    $user = $authManager->verifyToken($token);

    if (!$user) {
        http_response_code(401);
        return ['error' => 'Unauthorized'];
    }

    // Ticket routes
    if ($path[0] === 'tickets') {
        if ($method === 'POST') {
            $title = $input['title'] ?? '';
            $description = $input['description'] ?? '';
            $priority = $input['priority'] ?? 'medium';
            
            $result = $ticketManager->createTicket($user['id'], $title, $description, $priority);
            http_response_code(isset($result['error']) ? 400 : 201);
            return $result;
        }

        if ($method === 'GET') {
            $page = (int)($_GET['page'] ?? 1);
            $limit = (int)($_GET['limit'] ?? 10);
            $filters = [
                'status' => $_GET['status'] ?? '',
                'priority' => $_GET['priority'] ?? '',
                'search' => $_GET['search'] ?? ''
            ];

            return $ticketManager->getTickets($user['id'], $page, $limit, $filters);
        }

        if (isset($path[1])) {
            $ticketId = (int)$path[1];

            if ($method === 'GET') {
                $result = $ticketManager->getTicket($user['id'], $ticketId);
                if (isset($result['error'])) {
                    http_response_code(404);
                }
                return $result;
            }

            if ($method === 'PUT') {
                $result = $ticketManager->updateTicket($user['id'], $ticketId, $input);
                if (isset($result['error'])) {
                    http_response_code(400);
                }
                return $result;
            }
        }
    }

    // Logout
    if ($path[0] === 'auth' && $path[1] === 'logout' && $method === 'POST') {
        $authManager->logout($token);
        return ['success' => true];
    }

    http_response_code(404);
    return ['error' => 'Route not found'];
}

echo json_encode(handleRequest());
?>