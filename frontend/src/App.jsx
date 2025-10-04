// src/App.jsx
import { useState } from "react";
import {
  DndContext,
  closestCorners,
  useSensor,
  useSensors,
  PointerSensor,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

// Componente de tarea
function Task({ id, text }) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    margin: "5px 0",
    padding: "10px",
    background: "#2e2e2eff",
    borderRadius: "8px",
    cursor: "grab",
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      {text}
    </div>
  );
}

function App() {
  // Estado inicial con columnas y tareas
  const [columns, setColumns] = useState({
    todo: [
      { id: "1", text: "Aprender MERN" },
      { id: "2", text: "Hacer repo en GitHub" },
    ],
    "in-progress": [{ id: "3", text: "Practicar Drag & Drop" }],
    done: [{ id: "4", text: "Primer commit realizado ✅" }],
  });

  const sensors = useSensors(useSensor(PointerSensor));

  // Buscar en qué columna está una tarea
  const findContainer = (id) => {
    return Object.keys(columns).find((key) =>
      columns[key].some((task) => task.id === id)
    );
  };

  // Manejo del drag
  const handleDragEnd = ({ active, over }) => {
    if (!over) return;

    const sourceCol = findContainer(active.id);
    const destCol = findContainer(over.id);

    if (!sourceCol || !destCol) return;

    if (sourceCol === destCol) {
      // Reordenar dentro de la misma columna
      const oldIndex = columns[sourceCol].findIndex((t) => t.id === active.id);
      const newIndex = columns[destCol].findIndex((t) => t.id === over.id);

      setColumns((prev) => ({
        ...prev,
        [sourceCol]: arrayMove(prev[sourceCol], oldIndex, newIndex),
      }));
    } else {
      // Mover entre columnas
      const sourceTasks = [...columns[sourceCol]];
      const destTasks = [...columns[destCol]];

      const taskIndex = sourceTasks.findIndex((t) => t.id === active.id);
      const [movedTask] = sourceTasks.splice(taskIndex, 1);

      const destIndex = destTasks.findIndex((t) => t.id === over.id);
      destTasks.splice(
        destIndex >= 0 ? destIndex : destTasks.length,
        0,
        movedTask
      );

      setColumns((prev) => ({
        ...prev,
        [sourceCol]: sourceTasks,
        [destCol]: destTasks,
      }));
    }
  };

  // Renderizar columna
  const renderColumn = (id, title, color) => (
    <div
      style={{
        flex: 1,
        maxWidth: "300px", 
        background: color,
        padding: "15px",
        borderRadius: "8px",
        minHeight: "200px",
        boxSizing: "border-box",
        
      }}
    >
      <h2 style={{ textAlign: "center" }}>{title}</h2>
      <SortableContext
        items={columns[id].map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        {columns[id].map((task) => (
          <Task key={task.id} id={task.id} text={task.text} />
        ))}
      </SortableContext>
    </div>
  );

  return (
  <DndContext
    collisionDetection={closestCorners}
    sensors={sensors}
    onDragEnd={handleDragEnd}
  >
    <div
      style={{
        display: "flex",
        flexDirection: "column",     
        justifyContent: "center",   
        alignItems: "center",        
        height: "100vh",
        width: "100vw",
        boxSizing: "border-box",
        gap: "40px",                
      }}
    >
      <h1 style={{ color: "white", fontFamily: "sans-serif" }}>
        🧩 Drag and Drop TODO
      </h1>

      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: "25px",
          flexWrap: "wrap", 
        }}
      >
        {renderColumn("todo", "📝 TODO", "#ff8b8bff")}
        {renderColumn("in-progress", "⚡ In Progress", "#ffdd94ff")}
        {renderColumn("done", "✅ Done", "#beffbeff")}
      </div>
    </div>
  </DndContext>
);

}

export default App;
