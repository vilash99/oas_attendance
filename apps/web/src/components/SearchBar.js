import React from 'react';

const SearchBar = ({ searchInput, setSearchInput, setPage, setSearchTerm, placeHolders }) => {
  return (
    <div className="mb-4 flex gap-2">
      <input
        type="text"
        placeholder={`Search in ${placeHolders}`}
        value={searchInput}
        onChange={(e) => {
          setSearchInput(e.target.value);
        }}
        className="flex-grow px-4 py-2 bg-white border rounded"
      />
      <button
        onClick={() => {
          setPage(1); // reset to first page on new search
          setSearchTerm(searchInput.trim());
        }}
        className="bg-black text-white px-4 py-2 rounded hover:bg-gray-900 cursor-pointer"
      >
        Search
      </button>
    </div>
  );
};

export default SearchBar;
