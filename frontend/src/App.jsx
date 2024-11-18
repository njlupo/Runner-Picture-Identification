import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import UserPortal from './pages/UserPortal';
import AthleteSearch from './components/AthleteSearch';

const App = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/user-portal" element={<UserPortal />} />
        <Route path="/search" element={<AthleteSearch />} />
      </Routes>
    </Router>
  );
};

export default App;