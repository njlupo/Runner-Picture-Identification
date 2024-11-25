// App.jsx
import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider, PrivateRoute } from './components/auth/AuthComponents';
import HomePage from './pages/HomePage';
import UserPortal from './pages/UserPortal';
import AdminPortal from './pages/AdminPortal';
import AthleteSearch from './components/AthleteSearch';
import EventDetails from './pages/EventsPage';

const App = () => {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route 
            path="/user-portal" 
            element={
            
                <UserPortal />
            
            } 
          />
          <Route 
            path="/search" 
            element={
              <PrivateRoute>
                <AthleteSearch />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin" 
            element={
              <PrivateRoute adminRequired={true}>
                <AdminPortal />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/admin/events/:id" 
            element={
              <PrivateRoute adminRequired={true}>
                <EventDetails />
              </PrivateRoute>
            } 
          />
        </Routes>
      </Router>
    </AuthProvider>
  );
};

export default App;