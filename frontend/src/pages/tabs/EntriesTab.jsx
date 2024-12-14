import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const EntriesTab = ({ eventData }) => {
  const [columns, setColumns] = useState([]);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredEntries, setFilteredEntries] = useState([]);

  useEffect(() => {
    if (eventData?.entries && eventData.entries.length > 0) {
      const firstEntry = eventData.entries[0];
      const cols = getAllProperties(firstEntry);
      setColumns(cols);
      setFilteredEntries(eventData.entries);
    }
  }, [eventData]);

  const getAllProperties = (obj, prefix = '') => {
    let properties = [];
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        const value = obj[key];
        const newPrefix = prefix ? `${prefix}.${key}` : key;
        
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          properties = [...properties, ...getAllProperties(value, newPrefix)];
        } else {
          properties.push({
            key: newPrefix,
            label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ')
          });
        }
      }
    }
    return properties;
  };

  const getNestedValue = (obj, path) => {
    try {
      const value = path.split('.').reduce((acc, part) => acc && acc[part], obj);
      return value?.toString() || 'N/A';
    } catch {
      return 'N/A';
    }
  };

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });

    const sorted = [...filteredEntries].sort((a, b) => {
      const aValue = getNestedValue(a, key);
      const bValue = getNestedValue(b, key);
      
      if (aValue === 'N/A' && bValue === 'N/A') return 0;
      if (aValue === 'N/A') return 1;
      if (bValue === 'N/A') return -1;

      if (aValue < bValue) return direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return direction === 'asc' ? 1 : -1;
      return 0;
    });
    
    setFilteredEntries(sorted);
  };

  const handleSearch = (value) => {
    setSearchTerm(value);
    if (!eventData?.entries) return;

    const filtered = eventData.entries.filter((entry) => {
      return columns.some((col) => {
        const cellValue = getNestedValue(entry, col.key);
        return cellValue.toLowerCase().includes(value.toLowerCase());
      });
    });
    setFilteredEntries(filtered);
  };

  if (!eventData?.entries || eventData.entries.length === 0) {
    return (
      <Card className="bg-[#0e1117] border-white/10">
        <CardContent className="py-6">
          <p className="text-center text-white/50">No entries found for this meet</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#0e1117] border-white/10">
      <CardHeader className="border-b border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <CardTitle className="text-white">
            Meet Entries ({filteredEntries.length})
          </CardTitle>
          <div className="relative">
            <input
              type="text"
              placeholder="Search entries..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full sm:w-64 px-4 py-2 bg-white/5 border border-white/10 rounded-lg 
                       text-white placeholder:text-white/30 focus:outline-none focus:ring-2 
                       focus:ring-[#B91C1C]/50"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10">
                {columns.map((col) => (
                  <th 
                    key={col.key} 
                    onClick={() => handleSort(col.key)}
                    className="text-left py-4 px-6 text-white/70 hover:text-white cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      {col.label}
                      {sortConfig.key === col.key && (
                        <span className="text-xs">
                          {sortConfig.direction === 'asc' ? '▲' : '▼'}
                        </span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredEntries.map((entry, index) => (
                <tr 
                  key={entry.id || index} 
                  className="border-b border-white/10 hover:bg-white/5 transition-colors"
                >
                  {columns.map((col) => (
                    <td key={col.key} className="py-4 px-6 text-white/80">
                      {getNestedValue(entry, col.key)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
};

export default EntriesTab;