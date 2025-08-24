import React, { useCallback } from "react";
import { X } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';


const DraggablePillList = ({ items, allOptions, onRemove, droppableId, labelKey }) => (
  <Droppable droppableId={droppableId} direction="vertical">
    {(provided) => (
      <div ref={provided.innerRef} {...provided.droppableProps} className="flex flex-wrap gap-2 min-h-[36px]">
        {items.map((rawId, idx) => {
          const id = String(rawId); // ensure string
          const item = allOptions.find(opt => String(opt.id) === id);

          return (
            <Draggable key={id} draggableId={id} index={idx}>
              {(dragProvided) => (
                <div
                  ref={dragProvided.innerRef}
                  {...dragProvided.draggableProps}
                  {...dragProvided.dragHandleProps}
                  className="flex items-center gap-2 w-max"
                >
                  <span className={
                    `inline-block px-3 py-1 rounded-full text-xs font-semibold shadow
                     ${droppableId.includes('subject') ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`
                  }>
                    {item ? item[labelKey] : id}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(id)}
                    className="text-gray-400 hover:text-red-500 cursor-pointer"
                    aria-label="Remove"
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
            </Draggable>
          );
        })}
        {provided.placeholder}
      </div>
    )}
  </Droppable>
);


// --- Subject Selector Component ---
const SubjectSelector = ({ form, setForm, subjects }) => {
  const handleAddSubject = useCallback((e) => {
    const subId = e.target.value;
    if (subId && !form.subjects.includes(subId)) {
      setForm(prev => ({
        ...prev,
        subjects: [...prev.subjects, subId],
      }));
    }
  }, [form.subjects, setForm]);

  const handleRemove = useCallback((id) => {
    setForm(prev => ({
      ...prev,
      subjects: prev.subjects.filter(sid => sid !== id)
    }));
  }, [setForm]);

  return (
    <div className="mb-4">
      <label htmlFor="subject-select" className="block text-gray-700 mb-1">Subjects</label>
      <select
        id="subject-select"
        className="w-full border rounded px-3 py-2 mb-2"
        value=""
        onChange={handleAddSubject}
        disabled={subjects.length === 0}
      >
        <option value="">Select subject...</option>
        {subjects
          .filter(sub => !form.subjects.includes(sub.id))
          .map(sub => (
            <option key={sub.id} value={sub.id}>{sub.name}</option>
          ))}
      </select>
      <DraggablePillList
        items={form.subjects}
        allOptions={subjects}
        onRemove={handleRemove}
        droppableId="subjects-droppable"
        labelKey="name"
      />
    </div>
  );
};

// --- Time Slot Selector Component ---
const TimeSlotSelector = ({ form, setForm, timeSlots }) => {
  const handleAddSlot = useCallback((e) => {
    const slotId = e.target.value;
    if (slotId && !form.timeSlots.includes(slotId)) {
      setForm(prev => ({
        ...prev,
        timeSlots: [...prev.timeSlots, slotId],
      }));
    }
  }, [form.timeSlots, setForm]);

  const handleRemove = useCallback((id) => {
    setForm(prev => ({
      ...prev,
      timeSlots: prev.timeSlots.filter(timeSlotId => timeSlotId !== id)
    }));
  }, [setForm]);

  return (
    <div className="mb-4">
      <label htmlFor="time-slot-select" className="block text-gray-700 mb-1">Time Slots</label>
      <select
        id="time-slot-select"
        className="w-full border rounded px-3 py-2 mb-2"
        value=""
        onChange={handleAddSlot}
        disabled={timeSlots.length === 0}
      >
        <option value="">Select time slot...</option>
        {timeSlots
          .filter(slot => !form.timeSlots.includes(slot.id))
          .map(slot => (
            <option key={slot.id} value={slot.id}>{slot.slot}</option>
          ))}
      </select>
      <DraggablePillList
        items={form.timeSlots}
        allOptions={timeSlots}
        onRemove={handleRemove}
        droppableId="slots-droppable"
        labelKey="slot"
      />
    </div>
  );
};

// --- MAIN MODAL ---
const ClassModal = ({
  editId, handleSubmit, form, setForm, closeModal, subjects, timeSlots
}) => {
  // --- Unified Drag Handler for Both Droppable Lists ---
  const handleDragEnd = useCallback((result) => {
    if (!result.destination) return;
    const { source, destination } = result;

    if (source.droppableId !== destination.droppableId) return; // No cross-move

    if (source.droppableId === 'subjects-droppable') {
      const newSubjects = Array.from(form.subjects);
      const [removed] = newSubjects.splice(source.index, 1);
      newSubjects.splice(destination.index, 0, removed);
      setForm(prev => ({ ...prev, subjects: newSubjects }));
    } else if (source.droppableId === 'slots-droppable') {
      const newSlots = Array.from(form.timeSlots);
      const [removed] = newSlots.splice(source.index, 1);
      newSlots.splice(destination.index, 0, removed);
      setForm(prev => ({ ...prev, timeSlots: newSlots }));
    }
  }, [form.subjects, form.timeSlots, setForm]);

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
      <div className="bg-white w-full max-w-lg p-6 rounded shadow-lg relative">
        <h2 className="text-lg font-semibold mb-4">
          {editId ? 'Edit Class' : 'Add New Class'}
        </h2>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label htmlFor="class-name" className="block text-gray-700">Class Name</label>
            <input
              id="class-name"
              type="text"
              className="mt-1 w-full border rounded px-3 py-2"
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <DragDropContext onDragEnd={handleDragEnd}>
            <SubjectSelector form={form} setForm={setForm} subjects={subjects} />
            <TimeSlotSelector form={form} setForm={setForm} timeSlots={timeSlots} />
          </DragDropContext>
          <div className="flex justify-end gap-4">
            <button
              type="button"
              onClick={closeModal}
              className="bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 cursor-pointer"
            >
              {editId ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ClassModal;