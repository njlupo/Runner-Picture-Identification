import React from 'react';
import { Routes, Route } from 'react-router-dom';
import HomePage from './HomePage';
import UserPage from './UserPage';
import AdminPage from './AdminPage';

function App() {
  return (
    <div className="App">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/user" element={<UserPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </div>
  );
}

export default App;
