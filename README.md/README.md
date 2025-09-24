# mern-dnd-todo

Monorepo ejemplo: **M**ongoDB + **E**xpress + **R**eact + **N**ode con funcionalidad **drag-and-drop** para reordenar tareas.

---

## Estructura del repo

```
mern-dnd-todo/
│
├── backend/
│   ├── package.json
│   ├── server.js
│   ├── .env.example
│   ├── models/Task.js
│   └── routes/tasks.js
│
├── frontend/
│   ├── package.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── src/
│       ├── index.jsx
│       ├── App.jsx
│       ├── api.js
│       └── components/
│           ├── TaskItem.jsx
│           └── TaskBoard.jsx
│
├── .gitignore
└── README.md
```

---

## Backend: `backend/server.js`

```js
// backend/server.js
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const tasksRouter = require('./routes/tasks');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/tasks', tasksRouter);

const PORT = process.env.PORT || 5000;
const MONGO = process.env.MONGO_URI || 'mongodb://localhost:27017/mern_dnd_todo';

mongoose.connect(MONGO, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    console.log('Mongo connected');
    app.listen(PORT, () => console.log('Server running on', PORT));
  })
  .catch(err => console.error(err));
```

---

## Backend: `backend/models/Task.js`

```js
const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  completed: { type: Boolean, default: false },
  order: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Task', TaskSchema);
```

---

## Backend: `backend/routes/tasks.js`

```js
const express = require('express');
const router = express.Router();
const Task = require('../models/Task');

// List tasks sorted by `order`
router.get('/', async (req, res) => {
  const tasks = await Task.find().sort({ order: 1 });
  res.json(tasks);
});

// Create task
router.post('/', async (req, res) => {
  const { title } = req.body;
  const last = await Task.findOne().sort({ order: -1 });
  const order = last ? last.order + 1 : 0;
  const t = new Task({ title, order });
  await t.save();
  res.status(201).json(t);
});

// Update ordering + optional fields (bulk)
router.put('/reorder', async (req, res) => {
  const { items } = req.body; // [{id, order}, ...]
  const ops = items.map(i => Task.updateOne({ _id: i.id }, { $set: { order: i.order } }));
  await Promise.all(ops);
  res.json({ ok: true });
});

// Toggle complete
router.patch('/:id/toggle', async (req, res) => {
  const t = await Task.findById(req.params.id);
  t.completed = !t.completed;
  await t.save();
  res.json(t);
});

// Delete
router.delete('/:id', async (req, res) => {
  await Task.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
```

---

## Frontend: dependencias clave

- React
- Vite (o Create React App si prefieres)
- `@hello-pangea/dnd` (fork mantenido de react-beautiful-dnd)
- TailwindCSS

Instalación (desde `frontend/`):

```bash
npm install react react-dom @hello-pangea/dnd axios
# instalar tailwind según docs (ya incluí config de ejemplo)
```

---

## Frontend: `frontend/src/api.js`

```js
export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000/api';

export async function fetchTasks() {
  const res = await fetch(`${API_BASE}/tasks`);
  return res.json();
}

export async function createTask(title) {
  const res = await fetch(`${API_BASE}/tasks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title }) });
  return res.json();
}

export async function reorderTasks(items) {
  await fetch(`${API_BASE}/tasks/reorder`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
}

export async function toggleTask(id) {
  const res = await fetch(`${API_BASE}/tasks/${id}/toggle`, { method: 'PATCH' });
  return res.json();
}

export async function deleteTask(id) {
  await fetch(`${API_BASE}/tasks/${id}`, { method: 'DELETE' });
}
```

---

## Frontend: `frontend/src/components/TaskItem.jsx`

```jsx
import React from 'react';
import { Draggable } from '@hello-pangea/dnd';

export default function TaskItem({ task, index, onToggle, onDelete }) {
  return (
    <Draggable draggableId={task._id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={`p-3 rounded shadow-sm mb-2 flex items-center justify-between ${snapshot.isDragging ? 'bg-white/90 scale-105' : 'bg-white'}`}>

          <div className="flex items-center gap-3">
            <input type="checkbox" checked={task.completed} onChange={() => onToggle(task._id)} />
            <span className={task.completed ? 'line-through text-gray-400' : ''}>{task.title}</span>
          </div>

          <button onClick={() => onDelete(task._id)} className="text-sm opacity-60">Eliminar</button>
        </div>
      )}
    </Draggable>
  );
}
```

---

## Frontend: `frontend/src/components/TaskBoard.jsx`

```jsx
import React, { useEffect, useState } from 'react';
import { DragDropContext, Droppable } from '@hello-pangea/dnd';
import TaskItem from './TaskItem';
import * as api from '../api';

export default function TaskBoard() {
  const [tasks, setTasks] = useState([]);
  const [newTitle, setNewTitle] = useState('');

  useEffect(() => { load(); }, []);
  async function load() {
    const t = await api.fetchTasks();
    setTasks(t);
  }

  async function add() {
    if (!newTitle.trim()) return;
    const created = await api.createTask(newTitle.trim());
    setTasks(prev => [...prev, created]);
    setNewTitle('');
  }

  async function onToggle(id) {
    const updated = await api.toggleTask(id);
    setTasks(prev => prev.map(p => p._id === id ? updated : p));
  }

  async function onDelete(id) {
    await api.deleteTask(id);
    setTasks(prev => prev.filter(p => p._id !== id));
  }

  async function onDragEnd(result) {
    if (!result.destination) return;
    const from = result.source.index;
    const to = result.destination.index;
    const copy = Array.from(tasks);
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    // update local order
    setTasks(copy);
    // send new orders to backend
    const items = copy.map((t, i) => ({ id: t._id, order: i }));
    await api.reorderTasks(items);
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">MERN DnD To-Do</h1>

      <div className="flex gap-2 mb-4">
        <input className="flex-1 p-2 rounded border" value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Nueva tarea..." />
        <button onClick={add} className="px-4 py-2 rounded bg-sky-600 text-white">Agregar</button>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="tasks">
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps}>
              {tasks.map((t, i) => (
                <TaskItem key={t._id} task={t} index={i} onToggle={onToggle} onDelete={onDelete} />
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </div>
  );
}
```

---

## Frontend: `frontend/src/App.jsx`

```jsx
import React from 'react';
import TaskBoard from './components/TaskBoard';

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <TaskBoard />
    </div>
  );
}
```

> Nota: `App` está exportado como default (requisito para preview en canvas).

---

## `frontend/src/index.jsx` (Vite)

```jsx
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')).render(<App />)
```

---

## `frontend/package.json` example

```json
{
  "name": "frontend",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "start": "vite preview"
  },
  "dependencies": {
    "react": "^18.0.0",
    "react-dom": "^18.0.0",
    "@hello-pangea/dnd": "^13.1.0"
  }
}
```

---

## `.gitignore`

```gitignore
# Node
node_modules/
.env

# Build
/dist
/build

# OS
.DS_Store
```

---

## README (resumen rápido)

```
# MERN DnD To-Do

## Run
- Arrancar MongoDB local o usar Atlas.
- Backend:
  cd backend
  npm install
  copy .env.example -> .env (poner MONGO_URI)
  npm run dev (o node server.js)
- Frontend:
  cd frontend
  npm install
  npm run dev

El frontend consume: http://localhost:5000/api/tasks
```

---

## Consejos para subir a GitHub (rápido)

1. `git init` en la raíz.
2. Crear README.md y .gitignore (ya incluidos).
3. `git add .` `git commit -m "initial commit"`.
4. Crear repo en GitHub y seguir instrucciones para `git remote add origin ...` y `git push -u origin main`.

---

Si quieres, ahora:
- Te lo puedo separar en archivos reales y dejar listo para descargar.
- O te doy el **ZIP** con todo ya listo (lo genero aquí mismo).

Dime qué prefieres y sigo: preparo archivos para que los copies o te dejo el ZIP listo para subir.
