import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const EntriesTab = ({ eventData }) => {
  const [columns, setColumns] = useState([]);

  useEffect(() => {
    if (eventData?.entries && eventData.entries.length > 0) {
      const firstEntry = eventData.entries[0];
      const cols = getAllProperties(firstEntry);
      setColumns(cols);
    }
  }, [eventData]);

  // Function to recursively get all properties from an object
  const getAllProperties = (obj, prefix = '') => {
    let properties = [];
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        const value = obj[key];
        const newPrefix = prefix ? `${prefix}.${key}` : key;
        
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          // Recursively get properties of nested objects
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

  // Function to safely get nested object value
  const getNestedValue = (obj, path) => {
    return path.split('.').reduce((acc, part) => acc && acc[part], obj);
  };

  if (!eventData?.entries || eventData.entries.length === 0) {
    return (
      <Card className="bg-gray-900">
        <CardContent className="py-6">
          <p className="text-center text-gray-400">No entries found for this meet</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-gray-900">
      <CardHeader>
        <CardTitle>Meet Entries ({eventData.entries.length})</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800">
                {columns.map((col) => (
                  <th key={col.key} className="text-left py-3 text-gray-400 px-4">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {eventData.entries.map((entry, index) => (
                <tr key={entry.id || index} className="border-b border-gray-800">
                  {columns.map((col) => (
                    <td key={col.key} className="py-3 text-gray-200 px-4">
                      {getNestedValue(entry, col.key)?.toString() || 'N/A'}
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