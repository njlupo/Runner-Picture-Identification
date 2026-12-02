import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Users, Calendar, Trophy, Target, Layers, Award, MapPin, 
  School, Clock, Star, FileText, BarChart3, PieChart, Activity,
  ListFilter, Briefcase, GraduationCap, Map, Loader, Hash,
  Timer, TrendingUp, AlertCircle, UserCheck, UserX, User
} from 'lucide-react';
import Papa from 'papaparse';
import { API_URL } from "@/lib/config";
import { apiFetch } from "@/lib/api";

// Backend URL (same as in CSVTable)
const BACKEND_URL = `${API_URL}`;

// Stats card component for displaying key metrics
const StatsCard = ({ icon: Icon, title, value, description }) => (
  <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50 overflow-hidden group hover:border-blue-500/20 transition-colors duration-300">
    <CardContent className="p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-400">{title}</p>
          <h4 className="mt-2 text-2xl font-bold text-white group-hover:text-blue-400 transition-colors">{value}</h4>
          {description && (
            <p className="mt-1 text-sm text-gray-500">{description}</p>
          )}
        </div>
        <div className="p-2 bg-blue-500/10 rounded-xl group-hover:bg-blue-500/20 transition-colors">
          <Icon className="w-6 h-6 text-blue-400" />
        </div>
      </div>
    </CardContent>
  </Card>
);

// Bar graph component for simple bar visualizations
const BarGraph = ({ data, maxValue }) => (
  <div className="space-y-3">
    {data.map(({ label, value, secondaryLabel }) => (
      <div key={label} className="space-y-1">
        <div className="flex justify-between text-sm">
          <div className="flex items-center gap-2">
            <span className="text-gray-300 font-medium">{label}</span>
            {secondaryLabel && (
              <span className="text-gray-500 text-xs">({secondaryLabel})</span>
            )}
          </div>
          <span className="text-gray-400 font-medium">{value}</span>
        </div>
        <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-blue-600 to-blue-400 rounded-full transition-all duration-500"
            style={{ width: `${(value / maxValue) * 100}%` }}
          />
        </div>
      </div>
    ))}
  </div>
);

// Custom PieChart component without recharts
const CustomPieChart = ({ data, title, icon: Icon = PieChart }) => {
  const COLORS = ['#3b82f6', '#4f46e5', '#7c3aed', '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e'];
  const total = data.reduce((sum, item) => sum + item.value, 0);
  
  return (
    <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="w-5 h-5 text-blue-400" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center">
          {/* SVG Pie Chart */}
          <div className="relative w-48 h-48">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              {data.reduce((acc, item, index) => {
                const percentage = item.value / total;
                const startAngle = acc.angle;
                const endAngle = acc.angle + percentage * 360;
                const x1 = 50 + 40 * Math.cos((startAngle - 90) * Math.PI / 180);
                const y1 = 50 + 40 * Math.sin((startAngle - 90) * Math.PI / 180);
                const x2 = 50 + 40 * Math.cos((endAngle - 90) * Math.PI / 180);
                const y2 = 50 + 40 * Math.sin((endAngle - 90) * Math.PI / 180);
                const largeArcFlag = percentage > 0.5 ? 1 : 0;
                
                const pathData = [
                  `M 50 50`,
                  `L ${x1} ${y1}`,
                  `A 40 40 0 ${largeArcFlag} 1 ${x2} ${y2}`,
                  `Z`
                ].join(' ');
                
                acc.segments.push(
                  <path 
                    key={index} 
                    d={pathData} 
                    fill={COLORS[index % COLORS.length]}
                    stroke="#374151"
                    strokeWidth="0.5"
                  />
                );
                
                acc.angle = endAngle;
                return acc;
              }, { segments: [], angle: 0 }).segments}
              
              {/* Inner circle for donut effect */}
              <circle cx="50" cy="50" r="20" fill="#111827" />
            </svg>
          </div>
          
          {/* Legend */}
          <div className="mt-6 grid grid-cols-2 gap-2 w-full">
            {data.map((item, index) => (
              <div key={item.label} className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-sm" 
                  style={{ backgroundColor: COLORS[index % COLORS.length] }}
                />
                <span className="text-sm text-gray-300">{item.label}</span>
                <span className="text-sm text-gray-400 ml-auto">
                  {item.value} ({((item.value / total) * 100).toFixed(1)}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// Custom Bar Chart component without recharts
const CustomBarChart = ({ data, title, icon: Icon = BarChart3 }) => {
  const COLORS = ['#3b82f6', '#4f46e5', '#7c3aed', '#8b5cf6', '#a855f7'];
  const maxValue = Math.max(...data.map(item => item.value));
  
  return (
    <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="w-5 h-5 text-blue-400" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {data.map((item, index) => (
            <div key={item.label} className="space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-300">{item.label}</span>
                <span className="text-sm text-gray-400">{item.value}</span>
              </div>
              <div className="h-6 bg-gray-800 rounded overflow-hidden relative">
                <div 
                  className="h-full rounded transition-all duration-500 flex items-center pl-2"
                  style={{ 
                    width: `${(item.value / maxValue) * 100}%`,
                    backgroundColor: COLORS[index % COLORS.length] 
                  }}
                >
                  {(item.value / maxValue) > 0.3 && (
                    <span className="text-xs text-white font-medium">{item.value}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

// Bib range information card
const BibRangeCard = ({ bibData }) => {
  return (
    <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Hash className="w-5 h-5 text-blue-400" />
          Bib Number Ranges
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-blue-500/10 rounded-lg p-4">
              <div className="text-gray-400 text-sm mb-1">Minimum Bib</div>
              <div className="text-2xl font-bold text-white">{bibData.min}</div>
            </div>
            <div className="bg-blue-500/10 rounded-lg p-4">
              <div className="text-gray-400 text-sm mb-1">Maximum Bib</div>
              <div className="text-2xl font-bold text-white">{bibData.max}</div>
            </div>
          </div>
          
          <div className="relative pt-1">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold inline-block text-gray-400">
                  Bib Distribution
                </span>
              </div>
              <div>
                <span className="text-xs font-semibold inline-block text-gray-400">
                  {bibData.count} assigned
                </span>
              </div>
            </div>
            
            <div className="mt-2">
              <div className="h-4 bg-gray-800 rounded-full overflow-hidden relative flex items-center">
                {bibData.ranges.map((range, idx) => (
                  <div 
                    key={idx}
                    className="h-full flex items-center justify-center text-xs text-white font-medium"
                    style={{ 
                      width: `${range.percentage}%`,
                      backgroundColor: range.color,
                      position: 'relative'
                    }}
                  >
                    {range.percentage > 10 && (
                      <span className="z-10 whitespace-nowrap">
                        {range.label.substring(0, Math.floor(range.percentage/10))}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
            
            <div className="flex mt-2 text-xs justify-between space-x-1">
              {bibData.ranges.map((range, idx) => (
                <div key={`legend-${idx}`} className="flex items-center">
                  <div 
                    className="w-3 h-3 mr-1 rounded-sm" 
                    style={{ backgroundColor: range.color }}
                  />
                  <span className="text-gray-400">{range.label}</span>
                </div>
              ))}
            </div>
          </div>
          
          <div className="bg-blue-900/20 border border-blue-800/30 rounded-lg p-4 text-sm text-blue-300/90">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-4 h-4" />
              <span className="font-medium">Bib Assignments</span>
            </div>
            <p className="pl-6 text-blue-300/70">
              {bibData.unassigned} athletes ({bibData.unassignedPercent}%) don't have bib numbers assigned yet.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// State distribution card component
const StateDistributionCard = ({ stateData }) => {
  // Get top 5 states
  const topStates = stateData.slice(0, 5);
  
  return (
    <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Map className="w-5 h-5 text-blue-400" />
          Athlete Distribution by State
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2">
            {topStates.map(state => (
              <div key={state.label} className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 flex items-center justify-center bg-blue-500/20 rounded-full text-blue-400 font-bold">
                    {state.label}
                  </div>
                  <span className="text-gray-300">{state.label}</span>
                </div>
                <div className="text-gray-400 font-medium">{state.value} athletes</div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// Age distribution visualization
const AgeDistributionChart = ({ ageData }) => {
  const maxValue = Math.max(...ageData.ageData.map(item => item.value));
  
  return (
    <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="w-5 h-5 text-blue-400" />
          Age Distribution
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64 flex items-end justify-between gap-1 pb-2">
          {ageData.ageData.map((item, index) => (
            <div 
              key={item.age} 
              className="group relative flex flex-col items-center"
              style={{ height: '100%', width: `${90 / ageData.ageData.length}%` }}
            >
              <div className="absolute top-0 -mt-8 opacity-0 group-hover:opacity-100 transition-opacity text-xs text-gray-400 whitespace-nowrap">
                {item.value} athletes
              </div>
              <div 
                className="w-full bg-blue-500 hover:bg-blue-400 transition-colors rounded-t-sm"
                style={{ 
                  height: `${(item.value / maxValue) * 90}%`,
                  backgroundColor: `rgba(59, 130, 246, ${0.4 + (item.value / maxValue) * 0.6})`
                }}
              ></div>
              <span className="text-xs mt-1 text-gray-400">{item.age}</span>
            </div>
          ))}
        </div>
        
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="bg-gray-800/50 p-3 rounded-lg">
            <div className="text-gray-400 text-xs mb-1">Average Age</div>
            <div className="text-xl font-bold text-white">{ageData.avgAge} years</div>
          </div>
          <div className="bg-gray-800/50 p-3 rounded-lg">
            <div className="text-gray-400 text-xs mb-1">Age Range</div>
            <div className="text-xl font-bold text-white">{ageData.minAge} - {ageData.maxAge} years</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// Registration Timeline Chart
const RegistrationTimelineChart = ({ registrationData }) => {
  const maxCount = Math.max(...registrationData.timeline.map(item => item.count));
  
  return (
    <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Timer className="w-5 h-5 text-blue-400" />
          Registration Timeline
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64 flex flex-col">
          {/* Line chart for registrations over time */}
          <div className="flex items-end h-48 pb-2 relative">
            {/* Grid lines */}
            <div className="absolute inset-0 flex flex-col justify-between opacity-30">
              {[0, 1, 2, 3].map(i => (
                <div key={`grid-${i}`} className="w-full h-px bg-gray-600" />
              ))}
            </div>
            
            {/* Line points and segments */}
            <div className="absolute inset-0 flex items-end pb-2">
              <svg className="w-full h-full" viewBox={`0 0 ${registrationData.timeline.length * 20} 192`} preserveAspectRatio="none">
                <linearGradient id="lineGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.2" />
                </linearGradient>
                
                {/* Line */}
                <path 
                  d={registrationData.timeline.map((point, index) => {
                    const x = 10 + index * 20;
                    const y = 192 - (point.count / maxCount * 180);
                    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
                  }).join(' ') + 
                    ` L ${10 + (registrationData.timeline.length-1) * 20} 192 L 10 192 Z`}
                  fill="url(#lineGradient)"
                  opacity="0.4"
                />
                
                {/* Actual line */}
                <path 
                  d={registrationData.timeline.map((point, index) => {
                    const x = 10 + index * 20;
                    const y = 192 - (point.count / maxCount * 180);
                    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
                  }).join(' ')}
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                
                {/* Data points */}
                {registrationData.timeline.map((point, index) => {
                  const x = 10 + index * 20;
                  const y = 192 - (point.count / maxCount * 180);
                  return (
                    <circle 
                      key={index} 
                      cx={x} 
                      cy={y} 
                      r="3" 
                      fill="#3b82f6" 
                      stroke="#111827" 
                      strokeWidth="1"
                    />
                  );
                })}
              </svg>
            </div>
          </div>
          
          {/* X-axis labels */}
          <div className="flex justify-between text-xs text-gray-400 mt-2 px-2">
            {registrationData.timeline.filter((_, i) => i % Math.ceil(registrationData.timeline.length / 6) === 0 || i === registrationData.timeline.length - 1).map((point, i) => (
              <div key={`label-${i}`} className="overflow-hidden text-center">
                {point.date}
              </div>
            ))}
          </div>
          
          {/* Statistics */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="bg-green-900/20 p-2 rounded-lg flex flex-col items-center">
              <div className="text-gray-400 text-xs mb-1">Early Entries</div>
              <div className="text-md font-bold text-green-400">
                {registrationData.earlyPercent}%
              </div>
            </div>
            <div className="bg-yellow-900/20 p-2 rounded-lg flex flex-col items-center">
              <div className="text-gray-400 text-xs mb-1">Mid Period</div>
              <div className="text-md font-bold text-yellow-400">
                {registrationData.midPercent}%
              </div>
            </div>
            <div className="bg-red-900/20 p-2 rounded-lg flex flex-col items-center">
              <div className="text-gray-400 text-xs mb-1">Last Week</div>
              <div className="text-md font-bold text-red-400">
                {registrationData.latePercent}%
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// Registration Status Card
const RegistrationStatusCard = ({ statusData }) => {
  return (
    <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-blue-400" />
          Registration Status
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {statusData.map((status, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: status.color }}
                  />
                  <span className="text-sm font-medium text-gray-300">{status.label}</span>
                </div>
                <span className="text-sm text-gray-400">
                  {status.count} ({status.percentage}%)
                </span>
              </div>
              <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                <div 
                  className="h-full rounded-full transition-all duration-500"
                  style={{ 
                    width: `${status.percentage}%`,
                    backgroundColor: status.color
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

// Helper function to get unique items by key (replaces lodash uniqBy)
function getUniqueByKey(array, key) {
  const seen = new Set();
  return array.filter(item => {
    const value = item[key];
    if (!value || seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

// Helper function to count items by key (replaces lodash countBy)
function countByKey(array, key) {
  const counts = {};
  array.forEach(item => {
    const value = item[key];
    if (value) {
      counts[value] = (counts[value] || 0) + 1;
    }
  });
  return counts;
}

// Helper function to format data for charts
function formatForCharts(countObj, limit = 10) {
  return Object.entries(countObj)
    .filter(([key]) => key && key !== 'null' && key !== 'undefined')
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

// Helper to calculate age from birthdate
function calculateAge(birthdate) {
  if (!birthdate) return null;
  
  // Handle different date formats
  let dob;
  if (typeof birthdate === 'string') {
    if (birthdate.includes('/')) {
      // Format: MM/DD/YYYY or M/D/YYYY
      const parts = birthdate.split('/');
      if (parts.length === 3) {
        dob = new Date(parts[2], parts[0] - 1, parts[1]);
      } else {
        return null;
      }
    } else if (birthdate.length === 8 && !isNaN(birthdate)) {
      // Format: YYYYMMDD
      const year = birthdate.substring(0, 4);
      const month = birthdate.substring(4, 6);
      const day = birthdate.substring(6, 8);
      dob = new Date(year, month - 1, day);
    } else {
      // Try standard date parsing
      dob = new Date(birthdate);
    }
  } else {
    return null;
  }
  
  // Check if valid date
  if (isNaN(dob.getTime())) return null;
  
  // Calculate age
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  
  return age;
}

// Main component
const DetailsTab = ({ eventData }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [entriesData, setEntriesData] = useState([]);
  const [meetInfo, setMeetInfo] = useState({
    name: 'Event Details',
    meetDate: new Date().toLocaleDateString(),
    location: 'N/A',
    host: 'N/A'
  });

  // Load and parse CSV data from API
  useEffect(() => {
    const fetchCSVData = async () => {
      if (!eventData?.id) return;

      try {
        setLoading(true);
        console.log('Fetching CSV for meet:', eventData.id);
        
        const response = await apiFetch(`${BACKEND_URL}/api/meet/${eventData.id}/csv`, {
          headers: {
            'Accept': 'text/csv',
          }
        });
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const csvText = await response.text();
        console.log('CSV data received for analytics, starting parse');
        
        Papa.parse(csvText, {
          header: true,
          dynamicTyping: true,
          skipEmptyLines: true,
          complete: (results) => {
            console.log('DetailsTab parse complete:', results.data.length, 'rows');
            setEntriesData(results.data);
            
            // Extract meet info if available
            if (eventData.meet_info) {
              setMeetInfo({
                name: eventData.meet_info.name || 'Event Details',
                meetDate: eventData.meet_info.meet_date || new Date().toLocaleDateString(),
                location: eventData.meet_info.location || 'N/A',
                host: eventData.meet_info.host || 'N/A'
              });
            }
            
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

    fetchCSVData();
  }, [eventData?.id]);

  // Process data for visualizations using useMemo for optimization
  const processedData = useMemo(() => {
    if (!entriesData.length) return null;

    // Get column mapping based on the CSV structure
    const firstRow = entriesData[0];
    const getBibField = () => {
      // Check for common bib number field names
      const possibleFields = ['bib', 'Bib', 'BibNumber', 'bib_number', 'Comp Number', 'CompNumber'];
      for (const field of possibleFields) {
        if (firstRow.hasOwnProperty(field)) return field;
      }
      return null;
    };

    const getBirthdateField = () => {
      // Check for common birthdate field names
      const possibleFields = ['birthdate', 'birth_date', 'Birthdate', 'BirthDate', 'DOB', 'dob'];
      for (const field of possibleFields) {
        if (firstRow.hasOwnProperty(field)) return field;
      }
      return null;
    };

// Helper function to get registration date field
const getRegistrationDateField = () => {
  // Check for common registration date field names
  const possibleFields = ['registration_date', 'reg_date', 'Date Added', 'DateAdded', 'Date Registration Updated', 'DateRegistrationUpdated'];
  for (const field of possibleFields) {
    if (firstRow.hasOwnProperty(field)) return field;
  }
  return null;
};

const getAcceptanceStatusField = () => {
  // Check for common status field names
  const possibleFields = ['status', 'Status', 'AcceptanceStatus', 'acceptance_status', 'registration_status'];
  for (const field of possibleFields) {
    if (firstRow.hasOwnProperty(field)) return field;
  }
  return null;
};

// Determine the field names based on the first row
const fields = {
  bib: getBibField(),
  team: firstRow.hasOwnProperty('team_name') ? 'team_name' : 
        firstRow.hasOwnProperty('TeamName') ? 'TeamName' : 'team',
  gender: firstRow.hasOwnProperty('gender') ? 'gender' : 'Gender',
  grade: firstRow.hasOwnProperty('grade') ? 'grade' : 'Grade',
  division: firstRow.hasOwnProperty('division') ? 'division' : 'Division',
  state: firstRow.hasOwnProperty('team_state') ? 'team_state' : 
         firstRow.hasOwnProperty('Team State') ? 'Team State' : 'state',
  city: firstRow.hasOwnProperty('team_city') ? 'team_city' : 
        firstRow.hasOwnProperty('Team City') ? 'Team City' : 'city',
  birthdate: getBirthdateField(),
  registrationDate: getRegistrationDateField(),
  status: getAcceptanceStatusField(),
  athleteId: firstRow.hasOwnProperty('athlete_id') ? 'athlete_id' : 
             firstRow.hasOwnProperty('ANetAthleteId') ? 'ANetAthleteId' : 'id'
};

// Get unique athletes (using a uniquely identifying field)
const uniqueAthletes = getUniqueByKey(entriesData, fields.athleteId);

// Count entries by various dimensions
const teamCounts = countByKey(entriesData, fields.team);
const genderCounts = countByKey(entriesData, fields.gender);
const gradeCounts = countByKey(entriesData, fields.grade);
const divisionCounts = countByKey(entriesData, fields.division);
const stateCounts = countByKey(entriesData, fields.state);
const cityCounts = countByKey(entriesData, fields.city);
const statusCounts = fields.status ? countByKey(entriesData, fields.status) : {};

// Process grade data specially - standardize format and sort by grade level
const formatGradeData = () => {
  const gradeMap = {
    'Fr': 9, 'So': 10, 'Jr': 11, 'Sr': 12,
    '9': 9, '10': 10, '11': 11, '12': 12
  };
  
  const processed = Object.entries(gradeCounts)
    .filter(([key]) => key && key !== 'null' && key !== 'undefined')
    .map(([grade, count]) => {
      // Standardize grade format
      let displayGrade = grade;
      let sortValue = 0;
      
      if (grade in gradeMap) {
        sortValue = gradeMap[grade];
        // Convert numeric grades to text format for display
        if (['9', '10', '11', '12'].includes(grade.toString())) {
          const gradeNum = parseInt(grade);
          if (gradeNum === 9) displayGrade = 'Freshman';
          else if (gradeNum === 10) displayGrade = 'Sophomore';
          else if (gradeNum === 11) displayGrade = 'Junior';
          else if (gradeNum === 12) displayGrade = 'Senior';
        } else {
          // Convert abbreviated grades to full text
          if (grade === 'Fr') displayGrade = 'Freshman';
          else if (grade === 'So') displayGrade = 'Sophomore';
          else if (grade === 'Jr') displayGrade = 'Junior';
          else if (grade === 'Sr') displayGrade = 'Senior';
        }
      }
      
      return { 
        label: displayGrade, 
        value: count,
        sortOrder: sortValue
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
  
  return processed;
};

// Transform gender data for better labels
const formatGenderData = () => {
  return Object.entries(genderCounts)
    .filter(([key]) => key && key !== 'null' && key !== 'undefined')
    .map(([gender, count]) => ({
      label: gender === 'M' ? 'Male' : gender === 'F' ? 'Female' : gender,
      value: count
    }));
};

// Process bib number information
const processBibData = () => {
  if (!fields.bib) return null;
  
  const bibs = entriesData
    .map(entry => entry[fields.bib])
    .filter(bib => bib !== null && bib !== undefined && !isNaN(parseInt(bib)));
  
  if (bibs.length === 0) return null;
  
  const bibNumbers = bibs.map(bib => parseInt(bib));
  const minBib = Math.min(...bibNumbers);
  const maxBib = Math.max(...bibNumbers);
  
  // Calculate how many athletes don't have a bib
  const assignedCount = bibs.length;
  const unassignedCount = uniqueAthletes.length - assignedCount;
  const unassignedPercent = Math.round((unassignedCount / uniqueAthletes.length) * 100);
  
  // Create bib ranges
  const range = maxBib - minBib;
  const rangeSize = Math.ceil(range / 4); // Divide into 4 segments
  
  const ranges = [
    {
      label: `${minBib}-${minBib + rangeSize}`,
      min: minBib,
      max: minBib + rangeSize,
      count: bibNumbers.filter(bib => bib >= minBib && bib <= minBib + rangeSize).length,
      color: '#3b82f6' // blue
    },
    {
      label: `${minBib + rangeSize + 1}-${minBib + 2 * rangeSize}`,
      min: minBib + rangeSize + 1,
      max: minBib + 2 * rangeSize,
      count: bibNumbers.filter(bib => bib > minBib + rangeSize && bib <= minBib + 2 * rangeSize).length,
      color: '#8b5cf6' // purple
    },
    {
      label: `${minBib + 2 * rangeSize + 1}-${minBib + 3 * rangeSize}`,
      min: minBib + 2 * rangeSize + 1,
      max: minBib + 3 * rangeSize,
      count: bibNumbers.filter(bib => bib > minBib + 2 * rangeSize && bib <= minBib + 3 * rangeSize).length,
      color: '#ec4899' // pink
    },
    {
      label: `${minBib + 3 * rangeSize + 1}-${maxBib}`,
      min: minBib + 3 * rangeSize + 1,
      max: maxBib,
      count: bibNumbers.filter(bib => bib > minBib + 3 * rangeSize && bib <= maxBib).length,
      color: '#f43f5e' // red
    }
  ];
  
  // Calculate percentages for each range
  const totalBibs = bibNumbers.length;
  ranges.forEach(range => {
    range.percentage = Math.round((range.count / totalBibs) * 100);
  });
  
  return {
    min: minBib,
    max: maxBib,
    count: assignedCount,
    unassigned: unassignedCount,
    unassignedPercent,
    ranges
  };
};

// Process age distribution data
const processAgeData = () => {
  if (!fields.birthdate) return null;
  
  // Calculate ages from birthdates
  const ages = entriesData
    .map(entry => calculateAge(entry[fields.birthdate]))
    .filter(age => age !== null && age > 0 && age < 100); // Filter out invalid ages
  
  if (ages.length === 0) return null;
  
  // Calculate age stats
  const minAge = Math.min(...ages);
  const maxAge = Math.max(...ages);
  const avgAge = Math.round((ages.reduce((sum, age) => sum + age, 0) / ages.length) * 10) / 10;
  
  // Count athletes by age
  const ageCounts = {};
  ages.forEach(age => {
    ageCounts[age] = (ageCounts[age] || 0) + 1;
  });
  
  // Format data for chart
  const ageData = Object.entries(ageCounts)
    .map(([age, count]) => ({ age, value: count }))
    .sort((a, b) => parseInt(a.age) - parseInt(b.age));
  
  return {
    minAge,
    maxAge,
    avgAge,
    ageData
  };
};

// Process registration timeline data
const processRegistrationTimeline = () => {
  if (!fields.registrationDate) return null;
  
  // Extract dates and ensure they're valid
  const regDates = entriesData
    .map(entry => entry[fields.registrationDate])
    .filter(Boolean)
    .map(dateStr => {
      try {
        return new Date(dateStr);
      } catch (e) {
        return null;
      }
    })
    .filter(date => date instanceof Date && !isNaN(date));
  
  if (regDates.length === 0) return null;
  
  // Sort dates chronologically
  regDates.sort((a, b) => a - b);
  
  // Get earliest and latest registration dates
  const earliestDate = regDates[0];
  const latestDate = regDates[regDates.length - 1];
  
  // Calculate range in days
  const daysDiff = Math.ceil((latestDate - earliestDate) / (1000 * 60 * 60 * 24));
  
  // Determine interval spacing
  let interval;
  if (daysDiff <= 14) {
    interval = 1; // Daily if 2 weeks or less
  } else if (daysDiff <= 60) {
    interval = 3; // Every 3 days if 2 months or less
  } else {
    interval = 7; // Weekly otherwise
  }
  
  // Create timeline data points - using an object instead of Map
  const timelineMap = {};
  const formatDate = (date) => {
    return `${(date.getMonth() + 1).toString().padStart(2, '0')}/${date.getDate().toString().padStart(2, '0')}`;
  };
  
  // Initialize all dates in the range with zero counts
  for (let d = new Date(earliestDate); d <= latestDate; d.setDate(d.getDate() + interval)) {
    const dateKey = formatDate(d);
    timelineMap[dateKey] = 0;
  }
  
  // Count registrations by date
  regDates.forEach(date => {
    // Find the closest interval date
    const dateObj = new Date(date);
    const day = dateObj.getDate();
    const intervalDay = Math.floor(day / interval) * interval || 1;
    dateObj.setDate(intervalDay);
    
    const dateKey = formatDate(dateObj);
    if (dateKey in timelineMap) {
      timelineMap[dateKey] += 1;
    } else {
      // Handle edge case where the calculated key isn't in our map
      // Find the closest key
      let closestKey = Object.keys(timelineMap)[0];
      let minDiff = Math.abs(new Date(dateKey) - new Date(closestKey));
      
      for (const key of Object.keys(timelineMap)) {
        const diff = Math.abs(new Date(dateKey) - new Date(key));
        if (diff < minDiff) {
          closestKey = key;
          minDiff = diff;
        }
      }
      
      timelineMap[closestKey] += 1;
    }
  });
  
  // Convert object to array for the chart
  const timeline = Object.entries(timelineMap).map(([date, count]) => ({
    date,
    count
  }));
  
  // Calculate percentage of registrations in each period
  const totalCount = regDates.length;
  const thirdOfRange = Math.floor(daysDiff / 3);
  const earlyThreshold = new Date(earliestDate);
  earlyThreshold.setDate(earliestDate.getDate() + thirdOfRange);
  
  const midThreshold = new Date(earliestDate);
  midThreshold.setDate(earliestDate.getDate() + 2 * thirdOfRange);
  
  const earlyCount = regDates.filter(d => d <= earlyThreshold).length;
  const midCount = regDates.filter(d => d > earlyThreshold && d <= midThreshold).length;
  const lateCount = regDates.filter(d => d > midThreshold).length;
  
  const earlyPercent = Math.round((earlyCount / totalCount) * 100);
  const midPercent = Math.round((midCount / totalCount) * 100);
  const latePercent = Math.round((lateCount / totalCount) * 100);
  
  return {
    timeline,
    earliestDate: formatDate(earliestDate),
    latestDate: formatDate(latestDate),
    daysDiff,
    earlyPercent,
    midPercent,
    latePercent
  };
};

// Process registration status data
const processStatusData = () => {
  if (!fields.status) return null;
  
  const statusCounts = countByKey(entriesData, fields.status);
  const total = entriesData.length;
  
  const statusColors = {
    'New': '#3b82f6',      // Blue
    'Accepted': '#10b981', // Green
    'Pending': '#f59e0b',  // Yellow/Orange
    'Rejected': '#ef4444', // Red
    'Waitlisted': '#8b5cf6' // Purple
  };
  
  // Default colors for other statuses
  const defaultColors = ['#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b', '#10b981'];
  let colorIdx = 0;
  
  return Object.entries(statusCounts)
    .filter(([status]) => status && status !== 'null' && status !== 'undefined')
    .map(([status, count]) => {
      // Determine color - use predefined if available, otherwise cycle through defaults
      let color = statusColors[status];
      if (!color) {
        color = defaultColors[colorIdx % defaultColors.length];
        colorIdx++;
      }
      
      return {
        label: status,
        count,
        percentage: Math.round((count / total) * 100),
        color
      };
    })
    .sort((a, b) => b.count - a.count);
};

const teamData = formatForCharts(teamCounts);
const genderData = formatGenderData();
const gradeData = formatGradeData();
const divisionData = formatForCharts(divisionCounts);
const stateData = formatForCharts(stateCounts);
const cityData = formatForCharts(cityCounts, 15);
const bibData = processBibData();
const ageData = processAgeData();
const registrationData = processRegistrationTimeline();
const statusData = processStatusData();

// Calculate division statistics
const divisionStats = Object.keys(divisionCounts).length;

// Calculate total number of teams
const teamsCount = Object.keys(teamCounts).length;

// Find maximum values for bar scales
const maxValues = {
  teams: Math.max(...Object.values(teamCounts), 1),
  divisions: Math.max(...Object.values(divisionCounts), 1),
  cities: Math.max(...Object.values(cityCounts), 1),
  states: Math.max(...Object.values(stateCounts), 1),
  grades: Math.max(...Object.values(gradeCounts), 1)
};

return {
  totalAthletes: uniqueAthletes.length,
  totalEntries: entriesData.length,
  divisionCount: divisionStats,
  teamsCount: teamsCount,
  
  // Data for charts
  teamData,
  genderData,
  gradeData,
  divisionData,
  stateData,
  cityData,
  bibData,
  ageData,
  registrationData,
  statusData,
  
  // Data for simple bar graphs
  maxValues
};
// Return prepared data
  }, [entriesData]);

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-blue-400 text-center">
          <Loader className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>Loading event data...</p>
          {eventData?.storage?.source_file && (
            <p className="mt-2 text-blue-400/50 text-sm">
              Loading {eventData.storage.source_file}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="p-6 bg-red-900/20 border border-red-800 rounded-lg text-red-200">
        <h3 className="text-xl font-semibold mb-2 flex items-center">
          <FileText className="w-5 h-5 mr-2" />
          Error Loading Data
        </h3>
        <p>{error}</p>
        <p className="mt-4 text-sm">
          Please ensure the event data is available.
        </p>
        {eventData?.storage?.source_file && (
          <p className="mt-2 text-red-400/50 text-sm">
            Failed to load: {eventData.storage.source_file}
          </p>
        )}
      </div>
    );
  }

  // No data state
  if (!entriesData.length) {
    return (
      <div className="p-6 bg-gray-900/50 border border-gray-800/50 rounded-lg text-gray-400">
        <h3 className="text-xl font-semibold mb-2 flex items-center">
          <FileText className="w-5 h-5 mr-2" />
          No Data Available
        </h3>
        <p>There are no entries to analyze for this event.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          icon={Users}
          title="Total Athletes"
          value={processedData?.totalAthletes || 0}
          description="Unique participants"
        />
        <StatsCard
          icon={School}
          title="Teams"
          value={processedData?.teamsCount || 0}
          description="Participating teams"
        />
        <StatsCard
          icon={ListFilter}
          title="Divisions"
          value={processedData?.divisionCount || 0}
          description="Competition divisions"
        />
        <StatsCard
          icon={MapPin}
          title="Cities"
          value={processedData?.cityData?.length || 0}
          description="Represented locations"
        />
      </div>

      {/* Meet Information */}
      <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-400" />
            Event Information
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-4">
            <div>
              <p className="text-sm font-medium text-gray-400">Event Name</p>
              <p className="mt-1 text-white">{meetInfo?.name || 'Event Details'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-400">Date</p>
              <p className="mt-1 text-white">{meetInfo?.meetDate}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-400">Location</p>
              <p className="mt-1 text-white">{meetInfo?.location}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-400">Total Entries</p>
              <p className="mt-1 text-white">{processedData?.totalEntries || 0}</p>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Bib Number Information */}
      {processedData?.bibData && (
        <BibRangeCard bibData={processedData.bibData} />
      )}

      {/* Main Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gender Distribution Pie Chart */}
        {processedData?.genderData && processedData.genderData.length > 0 && (
          <CustomPieChart 
            data={processedData.genderData}
            title="Gender Distribution"
          />
        )}
        
        {/* Grade Level Distribution */}
        {processedData?.gradeData && processedData.gradeData.length > 0 && (
          <CustomBarChart 
            data={processedData.gradeData}
            title="Grade Level Distribution"
            icon={GraduationCap}
          />
        )}
        
        {/* Age Distribution Chart */}
        {processedData?.ageData && (
          <AgeDistributionChart ageData={processedData.ageData} />
        )}
        
        {/* Team Distribution */}
        {processedData?.teamData && processedData.teamData.length > 0 && (
          <CustomBarChart 
            data={processedData.teamData.slice(0, 5)}
            title="Top Teams by Athlete Count"
            icon={Briefcase}
          />
        )}
      </div>

      {/* Registration Data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Registration Timeline */}
        {processedData?.registrationData && (
          <RegistrationTimelineChart registrationData={processedData.registrationData} />
        )}
        
        {/* Registration Status */}
        {processedData?.statusData && processedData.statusData.length > 0 && (
          <RegistrationStatusCard statusData={processedData.statusData} />
        )}
      </div>

      {/* Location Data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* State Distribution */}
        {processedData?.stateData && processedData.stateData.length > 0 && (
          <StateDistributionCard 
            stateData={processedData.stateData}
          />
        )}
        
        {/* Cities Distribution */}
        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-blue-400" />
              Top Cities
            </CardTitle>
          </CardHeader>
          <CardContent>
            {processedData?.cityData && (
              <BarGraph 
                data={processedData.cityData.slice(0, 8)} 
                maxValue={processedData.maxValues.cities} 
              />
            )}
          </CardContent>
        </Card>
      </div>
      
      {/* Division Data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Division Distribution */}
        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-400" />
              Division Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {processedData?.divisionData && (
              <BarGraph 
                data={processedData.divisionData} 
                maxValue={processedData.maxValues.divisions} 
              />
            )}
          </CardContent>
        </Card>
        
        {/* More Stats Card */}
        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-400" />
              Event Insights
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-gray-800/50 rounded-lg">
                  <p className="text-sm font-medium text-gray-400 mb-1">Athletes per Team</p>
                  <p className="text-lg font-bold text-white">
                    {processedData?.teamData && Math.round(processedData.totalAthletes / processedData.teamsCount)}
                  </p>
                </div>
                <div className="p-3 bg-gray-800/50 rounded-lg">
                  <p className="text-sm font-medium text-gray-400 mb-1">Entries per Athlete</p>
                  <p className="text-lg font-bold text-white">
                    {processedData?.totalEntries && (Math.round((processedData.totalEntries / processedData.totalAthletes) * 10) / 10).toFixed(1)}
                  </p>
                </div>
                <div className="p-3 bg-gray-800/50 rounded-lg">
                  <p className="text-sm font-medium text-gray-400 mb-1">Top Division</p>
                  <p className="text-lg font-bold text-white">
                    {processedData?.divisionData && processedData.divisionData[0]?.label || 'N/A'}
                  </p>
                </div>
                <div className="p-3 bg-gray-800/50 rounded-lg">
                  <p className="text-sm font-medium text-gray-400 mb-1">Top Team</p>
                  <p className="text-lg font-bold text-white">
                    {processedData?.teamData && processedData.teamData[0]?.label || 'N/A'}
                  </p>
                </div>
              </div>
              
              {/* Event Summary */}
              <div className="bg-gray-800/30 p-4 rounded-lg mt-4">
                <p className="text-sm text-gray-300">
                  This event includes <span className="text-blue-400 font-medium">{processedData?.totalAthletes || 0}</span> athletes 
                  from <span className="text-blue-400 font-medium">{processedData?.teamsCount || 0}</span> teams
                  competing in <span className="text-blue-400 font-medium">{processedData?.divisionCount || 0}</span> divisions.
                  Athletes represent <span className="text-blue-400 font-medium">{processedData?.cityData?.length || 0}</span> different
                  cities and <span className="text-blue-400 font-medium">{processedData?.stateData?.length || 0}</span> states.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DetailsTab;