import React from 'react';

const Loading = ({ loading }) => {
  if (!loading) return null;
  return (
    <div className="flex items-center justify-center h-screen">
      <div className="loader" />
    </div>
  );

};

export default Loading;
