import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import UserPortal from './pages/UserPortal';
import AdminPortal from './pages/AdminPortal';
import AthleteSearch from './components/AthleteSearch';

const App = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/user-portal" element={<UserPortal />} />
        <Route path="/search" element={<AthleteSearch />} />
        <Route path="/admin" element={<AdminPortal />} />
      </Routes>
    </Router>
  );
};

export default App;