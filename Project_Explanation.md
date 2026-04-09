# GenAI Interview Coach - Project Explanation

This document provides a comprehensive breakdown of the "GenAI Interview Coach" project, explaining the architecture, the purpose of each created file, its significance, and why it is necessary. It also includes potential technical questions a teacher might ask during an evaluation.

## 1. Project Overview
The GenAI Interview Coach is a full-stack web application built using the MERN stack (MongoDB, Express.js, React, Node.js) integrated with Google's Gemini AI. The core purpose is to help users prepare for interviews by conducting automated, AI-driven mock interviews, processing uploaded resumes (PDFs), and generating detailed performance reports.

---

## 2. Backend Architecture (`Backend/`)
The backend is a RESTful API built with Express.js that handles user authentication, database operations, and the integration with the generative AI model.

### Entry Points & Setup
- **`server.js`**: 
  - **What it does**: The main entry point that starts the Node.js server.
  - **Significance & Necessity**: Necessary to bind the Express application to a specific network port (e.g., 3000) and start listening for incoming HTTP requests. It separates the server initialization from the application logic.
- **`src/app.js`**: 
  - **What it does**: Configures the Express application, sets up global middlewares (like CORS, JSON parsing, cookie-parser), and mounts the main API routes (`/api/auth`, `/api/interview`).
  - **Significance & Necessity**: Centers the configuration and middleware setup in one clean file, making the codebase modular and easier to test.

### Configuration
- **`src/config/database.js`**: 
  - **What it does**: Establishes the connection to the MongoDB database using Mongoose.
  - **Significance & Necessity**: Essential for connecting the backend server to the persistence layer. Decoupling this allows for easier connection management and error handling.
- **`.env` & `.env.example`**:
  - **What it does**: Stores sensitive environment variables (like Database URI, JWT secrets, Gemini AI API keys).
  - **Significance & Necessity**: Crucial for security. We never hardcode secrets in the codebase.

### Data Models (`src/models/`)
- **`user.model.js`**: 
  - **What it does**: Defines the Mongoose schema for a User (e.g., email, password, profile details) and handles password hashing (using `bcryptjs`).
  - **Significance & Necessity**: Enforces a strict structure for user data in the NoSQL database and encapsulates security logic (hashing) before saving.
- **`interviewReport.model.js`**: 
  - **What it does**: Stores the structure of the generated interview reports (scores, feedback, resume context, Q&A logs).
  - **Significance & Necessity**: Allows us to persist the mock interview results so the user can review them later.
- **`blacklist.model.js`**: 
  - **What it does**: Used to store invalidated JSON Web Tokens (JWT).
  - **Significance & Necessity**: Essential for implementing a secure "logout" feature in a stateless JWT authentication system.

### Controllers & Business Logic (`src/controllers/`)
- **`auth.controller.js`**: 
  - **What it does**: Contains the logic for user registration, login, and logout. Verifies credentials and issues JWTs.
  - **Significance & Necessity**: Separates the routing definition from the actual business logic, keeping the code clean and maintainable.
- **`interview.controller.js`**: 
  - **What it does**: Handles the core logic for starting an interview, processing resume uploads (using `multer` and `pdf-parse`), querying the AI, and fetching reports.
  - **Significance & Necessity**: The heart of the project's backend capability. Coordinates the flow of data between the frontend, the database, and the GenAI services.

### Routes (`src/routes/`)
- **`auth.routes.js` & `interview.routes.js`**: 
  - **What it does**: Defines the specific HTTP endpoints (GET, POST) and maps them to the corresponding controller functions.
  - **Significance & Necessity**: Acts as the traffic controller, determining how the application responds to client requests.

### Generative AI Integration (`src/genai/`)
- **`genaiClient.js` & `config.js`**: 
  - **What it does**: Initializes the client for Google's Gemini API (`@google/genai`), setting up generation configurations. Contains pipelines and structured prompts.
  - **Significance & Necessity**: Abstracts the complexity of interacting with the AI. Using structured prompts and schemas (via `zod`) ensures the AI returns predictable, JSON-formatted responses instead of generic text.

---

## 3. Frontend Architecture (`Frontend/`)
The frontend is a Single Page Application (SPA) built using React.js and Vite, providing an interactive user interface.

### Entry Points & Routing
- **`src/main.jsx` & `src/App.jsx`**: 
  - **What it does**: `main.jsx` attaches the React app to the DOM. `App.jsx` wraps the application in state providers (Context API) and the router.
  - **Significance & Necessity**: Fundamental to launching any React application. The Providers ensure global state is accessible anywhere.
- **`src/app.routes.jsx`**: 
  - **What it does**: Defines the navigation paths using `react-router` (e.g., `/login`, `/register`, `/`, `/interview/:id`). Contains route guards (`<Protected>`) to prevent unauthorized access.
  - **Significance & Necessity**: Allows the SPA to have multiple "pages" without reloading the browser window, giving a smooth user experience. 

### Features & Components (`src/features/`)
The frontend utilizes a feature-based architecture, grouping files by functionality rather than file type.
- **`auth/` (Login, Register, Context)**: 
  - **What it does**: Pages for user authentication (`Login.jsx`, `Register.jsx`). The `auth.context.jsx` manages the global user state (whether someone is logged in or not).
  - **Significance & Necessity**: Handles the collection of credentials and manages the user session across the app.
- **`interview/` (Home, Interview, Context)**: 
  - **What it does**: `Home.jsx` acts as the dashboard where users can upload resumes and start sessions. `Interview.jsx` is the core interface where the chat with the AI takes place. `interview.context.jsx` manages the state of the active interview.
  - **Significance & Necessity**: This is the primary user-facing aspect of the project where they actually interact with the AI coach.

---

## 4. Why this specific Tech Stack?
- **MongoDB & Mongoose**: Flexible schema design, allowing us to easily alter the structure of an Interview Report without complex database migrations.
- **Express.js & Node.js**: Fast, non-blocking I/O, perfect for handling asynchronous operations like waiting for AI responses or file processing.
- **React**: Component-based architecture making the complex UI of an active interview easily manageable and reactive to state changes.
- **Gemini API**: Chosen for its high performance, low latency, and ability to handle large context windows (like reading whole resumes) efficiently compared to struggling with hosting complex open-source models locally.

---

## 5. Technical Questions Your Teacher Might Ask

Here is a list of potential questions covering different aspects of the project that you should be prepared to answer:

### Architecture & Backend
1. **Explain the flow of a request from the frontend to the backend when a user starts an interview.** 
   *(Expected answer: React UI -> Axios POST request -> Express router `interview.routes` -> `interview.controller` -> Multer/PDF parsing -> GenAI client creates session -> DB saves initial report -> Response back to React).*
2. **Why did you use stateless JWTs instead of sessions for authentication? How are you handling the logout process?** 
   *(Expected answer: JWTs are scalable for REST APIs. Logout is handled using a token blacklist model in MongoDB or clearing cookies).*
3. **What is the purpose of `multer` and `pdf-parse` in your backend? How does the AI know about the user's resume?**
   *(Expected answer: Multer intercepts the file upload stream. `pdf-parse` reads the binary PDF data and extracts raw text. This raw text is injected into the initial system prompt sent to Gemini).*
4. **How did you securely store sensitive information like the Gemini API Key or Database URI?**
   *(Expected answer: Using a `.env` file that is ignored by Git (`.gitignore`), keeping secrets out of the source code).*

### Frontend & React
5. **Why did you use the Context API for Authentication and Interviews rather than just passing props?**
   *(Expected answer: To avoid "prop drilling." Auth status is needed globally (by the router, navbar, and protected routes), so Context makes it available everywhere).*
6. **What is a "Protected Route" conceptually, and how did you implement it in `app.routes.jsx`?**
   *(Expected answer: A wrapper component that checks the `AuthContext`. If the user is unauthenticated, it redirects them to `/login`; otherwise, it renders the children).*
7. **How does React communicate with your Express backend?**
   *(Expected answer: Through asynchronous HTTP requests using the `axios` library, sending and receiving JSON).*

### AI Integration
8. **Why did you choose Google's Gemini API over a local open-source model (like Llama) or OpenAI?**
   *(Expected answer: Performance/latency, generous free-tier limits, large context window suitable for analyzing dense resumes seamlessly, and ease of JSON/structured data enforcement).*
9. **How do you ensure the AI returns data that your React frontend can parse (e.g., for showing specific scores or bullet points), rather than just a massive paragraph of text?**
   *(Expected answer: Using structured prompts and schema validation. The `zod` library is used in the backend to define exact JSON schemas that the Gemini API is instructed to follow).*
10. **What is the most challenging bug you faced while integrating the Generative AI, and how did you fix it?**
    *(Tip: Prepare a personal story for this answer, e.g., handling asynchronous timeouts during big resume uploads or parsing malformed JSON from the AI).*
