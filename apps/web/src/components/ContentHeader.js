import React from 'react';

const ContentHeader = ({ title, isAdmin, openModal, buttonText }) => {
  return (
    <header className="mb-6 flex items-center justify-between">
      <h1 className="text-2xl font-bold text-gray-800">{title}</h1>

      {isAdmin && (
        <button
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 cursor-pointer"
          onClick={() => openModal()}
        >
          {buttonText}
        </button>
      )}
    </header>
  );
};

export default ContentHeader;
