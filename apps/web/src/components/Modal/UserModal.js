import React, { useCallback } from 'react';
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
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold shadow bg-blue-100 text-blue-700">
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


const ClassSelector = ({ form, setForm, classes }) => {
  const handleAddClass = useCallback((e) => {
    const classId = e.target.value;
    if (!classId) return;
    const idStr = String(classId);
    if (!Array.isArray(form.classes)) return;

    if (!form.classes.includes(idStr)) {
      setForm(prev => ({
        ...prev,
        classes: [...prev.classes, idStr],
      }));
    }
  }, [form.classes, setForm]);

  const handleRemove = useCallback((id) => {
    const idStr = String(id);

    setForm(prev => ({
      ...prev,
      classes: prev.classes.filter(cid => cid !== idStr)
    }));
  }, [setForm]);

  const classOptions = Array.isArray(classes) ? classes : [];

  return (
    <div className="mb-4">
      <label htmlFor="class-select" className="block text-gray-700 mb-1">Classes</label>
      <select
        id="class-select"
        className="w-full border rounded px-3 py-2 mb-2"
        value=""
        onChange={handleAddClass}
        disabled={classOptions.length === 0}
      >
        <option value="">Select class...</option>
        {classOptions
          .filter(cls => !(form.classes || []).includes(String(cls.id)))
          .map(cls => (
            <option key={cls.id} value={cls.id}>{cls.name}</option>
          ))}
      </select>
      <DraggablePillList
        items={form.classes || []}
        allOptions={classOptions}
        onRemove={handleRemove}
        droppableId="classes-droppable"
        labelKey="name"
      />
    </div>
  );
};

const UserModal = ({ editId, handleSubmit, form, setForm, closeModal, role, classes }) => {
  const handleDragEnd = useCallback((result) => {
    if (!result.destination) return;
    const { source, destination } = result;
    if (source.droppableId !== destination.droppableId) return; // No cross-move

    if (source.droppableId === 'classes-droppable') {
      const newClasses = Array.from(form.classes);
      const [removed] = newClasses.splice(source.index, 1);
      newClasses.splice(destination.index, 0, removed);
      setForm(prev => ({ ...prev, classes: newClasses }));
    }
  }, [form.classes, setForm]);

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
      <div className="bg-white w-full max-w-md p-6 rounded shadow-lg relative">
        <h2 className="text-lg font-semibold mb-4">
          {editId ? `Edit ${role}` : `Add New ${role}`}
        </h2>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-gray-700">Name</label>
            <input
              type="text"
              className="mt-1 w-full border rounded px-3 py-2"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div className="mb-4">
            <label className="block text-gray-700">Email</label>
            <input
              type="email"
              className="mt-1 w-full border rounded px-3 py-2"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>

          <div className="mb-4">
            <label className="block text-gray-700">Phone</label>
            <input
              type="text"
              className="mt-1 w-full border rounded px-3 py-2"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <DragDropContext onDragEnd={handleDragEnd}>
            <ClassSelector form={form} setForm={setForm} classes={classes} />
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

export default UserModal;
