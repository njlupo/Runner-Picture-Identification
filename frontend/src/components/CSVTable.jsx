import React, { useState, useEffect } from 'react';
import Papa from 'papaparse';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader } from 'lucide-react';
import { API_URL } from "@/lib/config";
import { apiFetch } from "@/lib/api";

const BACKEND_URL = `${API_URL}`
const CSVTable = ({ eventData }) => {
  const [data, setData] = useState({ headers: [], rows: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredRows, setFilteredRows] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 50;

  useEffect(() => {
    const fetchAndParseCSV = async () => {
      if (!eventData?.id) return;

      try {
        setLoading(true);
        console.log('Fetching CSV for meet:', eventData.id);
        console.log('Storage info:', eventData.storage);
        
        const response = await apiFetch(`${BACKEND_URL}/api/meet/${eventData.id}/csv`, {
          headers: {
            'Accept': 'text/csv',
          }
        });
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const csvText = await response.text();
        console.log('CSV data received, starting parse');
        
        Papa.parse(csvText, {
          header: true,
          dynamicTyping: true,
          skipEmptyLines: true,
          complete: (results) => {
            console.log('Parse complete:', results.data.length, 'rows');
            const headers = results.meta.fields.map(field => ({
              key: field,
              label: field.charAt(0).toUpperCase() + field.slice(1).replace(/_/g, ' ')
            }));
            
            setData({
              headers,
              rows: results.data
            });
            setFilteredRows(results.data);
            setLoading(false);
          },
          error: (error) => {
            console.error('Parse error:', error);
            setError(`Error parsing CSV: ${error}`);
            setLoading(false);
          }
        });
      } catch (error) {
        console.error('Fetch error:', error);
        setError(`Error fetching CSV: ${error.message}`);
        setLoading(false);
      }
    };

    fetchAndParseCSV();
  }, [eventData?.id]);

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });

    const sorted = [...filteredRows].sort((a, b) => {
      if (a[key] === null || a[key] === undefined) return 1;
      if (b[key] === null || b[key] === undefined) return -1;
      
      const aValue = a[key]?.toString().toLowerCase() ?? '';
      const bValue = b[key]?.toString().toLowerCase() ?? '';
      
      // Handle numeric values
      const aNum = Number(aValue);
      const bNum = Number(bValue);
      if (!isNaN(aNum) && !isNaN(bNum)) {
        return direction === 'asc' ? aNum - bNum : bNum - aNum;
      }
      
      return direction === 'asc' 
        ? aValue.localeCompare(bValue, undefined, {numeric: true})
        : bValue.localeCompare(aValue, undefined, {numeric: true});
    });
    
    setFilteredRows(sorted);
    setCurrentPage(1);
  };

  const handleSearch = (value) => {
    setSearchTerm(value);
    
    const filtered = data.rows.filter((row) => {
      return Object.values(row).some(val => {
        if (val === null || val === undefined) return false;
        return val.toString().toLowerCase().includes(value.toLowerCase());
      });
    });
    
    setFilteredRows(filtered);
    setCurrentPage(1);
  };

  if (loading) {
    return (
      <Card className="w-full bg-[#0e1117] border-white/10">
        <CardContent className="py-12">
          <div className="flex flex-col items-center justify-center">
            <Loader className="w-8 h-8 animate-spin text-[#B91C1C]" />
            <p className="mt-4 text-white/50">Loading meet entries...</p>
            {eventData?.storage?.source_file && (
              <p className="mt-2 text-white/30 text-sm">
                Loading {eventData.storage.source_file}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="w-full bg-[#0e1117] border-white/10">
        <CardContent className="py-6">
          <div className="text-center">
            <p className="text-xl font-semibold text-red-500 mb-2">Error Loading Entries</p>
            <p className="text-sm text-red-400/80">{error}</p>
            {eventData?.storage?.source_file && (
              <p className="mt-4 text-white/30 text-sm">
                Failed to load: {eventData.storage.source_file}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!data.rows.length) {
    return (
      <Card className="w-full bg-[#0e1117] border-white/10">
        <CardContent className="py-12">
          <div className="text-center text-white/50">
            No entries found
          </div>
        </CardContent>
      </Card>
    );
  }

  const pageCount = Math.ceil(filteredRows.length / rowsPerPage);
  const paginatedRows = filteredRows.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  return (
    <Card className="w-full bg-[#0e1117] border-white/10">
      <CardHeader className="border-b border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <CardTitle className="text-white">
            Meet Entries ({filteredRows.length})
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
                {data.headers.map((col) => (
                  <th 
                    key={`header-${col.key}`}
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
              {paginatedRows.map((row, rowIndex) => (
                <tr 
                  key={`row-${rowIndex}-${row.id || rowIndex}`}
                  className="border-b border-white/10 hover:bg-white/5 transition-colors"
                >
                  {data.headers.map((col) => (
                    <td 
                      key={`cell-${rowIndex}-${col.key}`}
                      className="py-4 px-6 text-white/80"
                    >
                      {row[col.key]?.toString() || 'N/A'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pageCount > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-white/10">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="px-4 py-2 text-white bg-white/5 rounded-lg disabled:opacity-50 
                       hover:bg-white/10 transition-colors disabled:hover:bg-white/5"
            >
              Previous
            </button>
            <span className="text-white">
              Page {currentPage} of {pageCount}
            </span>
            <button
              onClick={() => setCurrentPage(prev => Math.min(pageCount, prev + 1))}
              disabled={currentPage === pageCount}
              className="px-4 py-2 text-white bg-white/5 rounded-lg disabled:opacity-50 
                       hover:bg-white/10 transition-colors disabled:hover:bg-white/5"
            >
              Next
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CSVTable;