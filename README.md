# Wari Frontend

> A responsive React client for real-time one-to-one chat.

Wari is a browser-based chat application where authenticated users can find people, start conversations, and exchange messages in real time. This repository contains the React/Vite client, including authentication screens, chat UI, API integration, Socket.IO events, presence, typing indicators, and message status updates.

## TECH STACK
*React, Vite, React Router, Axios, Socket.IO Client, CSS*

## Features

- Login and registration flows
- Protected chat route
- User search and conversation creation
- Realtime one-to-one messaging
- Online/offline presence and last-seen display
- Typing indicators
- Sent, delivered, and read message states
- Reconnection handling for active conversations
- Responsive sidebar, chat window, message list, and composer
- Keyboard-visible focus states and reduced-motion support

## Technical structure

```text
src/
├── api/              Axios configuration
├── components/       Chat, layout, presence, user-search, and UI components
├── context/          Authentication and Socket.IO state
├── hooks/            Conversation, message, presence, and socket behavior
├── pages/            Login, registration, and chat screens
├── routes/           Protected route handling
├── services/         REST service functions
└── utils/            Formatting and user helpers
```

The client keeps transport concerns separate from UI concerns:

- `context/` owns authentication and the shared Socket.IO connection.
- `services/` owns REST requests.
- `hooks/` coordinates conversation and message behavior.
- `components/` renders the chat experience.

## Run locally

### Prerequisites

- Node.js
- The Wari backend service running locally

### Install

```bash
npm install
```

### Configure environment

Create a `.env` file:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

If the frontend and backend are served from the same origin, these variables can be omitted and the client will use the current browser origin.

### Start development server

```bash
npm run dev
```

The Vite development server runs on `http://localhost:5173` by default.

## Checks

```bash
npm run lint
npm run build
```

