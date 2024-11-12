// src/components/user/SearchScreen.js
import React, { useState } from 'react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { ArrowLeft, Search } from 'lucide-react';

const SearchScreen = ({ onBack }) => {
  const [searchData, setSearchData] = useState({
    firstName: '',
    lastName: '',
    team: ''
  });
  const [searchResults, setSearchResults] = useState(null);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setSearchData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    // Here you would typically make an API call to search for photos
    // For now, we'll just log the search data
    console.log('Searching for:', searchData);
    // Mock search results
    setSearchResults({
      found: true,
      message: `Found photos for ${searchData.firstName} ${searchData.lastName} from ${searchData.team}`
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="container mx-auto max-w-2xl">
        <Button
          variant="ghost"
          className="mb-6"
          onClick={onBack}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Search Your Photos</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSearch} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    First Name
                  </label>
                  <Input
                    name="firstName"
                    value={searchData.firstName}
                    onChange={handleInputChange}
                    placeholder="Enter first name"
                    required
                  />
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Last Name
                  </label>
                  <Input
                    name="lastName"
                    value={searchData.lastName}
                    onChange={handleInputChange}
                    placeholder="Enter last name"
                    required
                  />
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Team
                  </label>
                  <Input
                    name="team"
                    value={searchData.team}
                    onChange={handleInputChange}
                    placeholder="Enter team name"
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full">
                <Search className="mr-2 h-4 w-4" />
                Search Photos
              </Button>
            </form>

            {searchResults && (
              <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                <p className="text-blue-700">{searchResults.message}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SearchScreen;