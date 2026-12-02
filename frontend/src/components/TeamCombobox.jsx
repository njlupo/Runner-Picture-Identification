// TeamCombobox.jsx
import React, { useState, useEffect } from 'react';
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "./ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "./ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./ui/popover";
import { API_URL } from "@/lib/config";
import { apiFetch } from "@/lib/api";

const TeamCombobox = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    const fetchTeams = async () => {
      try {
        console.log('Fetching teams...');
        setLoading(true);
        const response = await apiFetch(`${API_URL}/api/athletes/teams`);
        console.log('Response status:', response.status);
        
        if (!response.ok) throw new Error('Failed to fetch teams');
        
        const data = await response.json();
        console.log('Received teams:', data);
        
        // Sort teams alphabetically
        const sortedTeams = data.sort((a, b) => a.name.localeCompare(b.name));
        setTeams(sortedTeams);
        setError(null);
      } catch (err) {
        console.error('Error fetching teams:', err);
        setError('Failed to load teams');
        setTeams([]);
      } finally {
        setLoading(false);
      }
    };

    fetchTeams();
  }, []);

  // Function to filter teams based on input
  const filteredTeams = teams.filter(team => 
    team.name.toLowerCase().startsWith(inputValue.toLowerCase())
  );

  console.log('Current state:', {
    teamsCount: teams.length,
    filteredCount: filteredTeams.length,
    loading,
    error,
    inputValue
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between bg-white/10 border-white/20 text-white hover:bg-white/20"
        >
          {value
            ? teams.find((team) => team.id === value)?.name || "Select team..."
            : "Select team..."}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0 bg-gray-900 border-gray-800">
        <Command shouldFilter={false}>
          <CommandInput 
            placeholder="Type team name..." 
            className="bg-gray-900 text-white border-gray-800"
            value={inputValue}
            onValueChange={setInputValue}
          />
          <CommandEmpty className="py-6 text-center text-sm text-gray-400">
            {loading ? (
              "Loading teams..."
            ) : error ? (
              <span className="text-red-400">{error}</span>
            ) : (
              "No team found"
            )}
          </CommandEmpty>
          <CommandGroup className="max-h-60 overflow-auto">
            {filteredTeams.map((team) => (
              <CommandItem
                key={team.id}
                value={team.name}
                onSelect={() => {
                  onChange(team.id === value ? "" : team.id);
                  setInputValue('');
                  setOpen(false);
                }}
                className="text-white hover:bg-gray-800"
              >
                <Check
                  className={`mr-2 h-4 w-4 ${
                    value === team.id ? "opacity-100" : "opacity-0"
                  }`}
                />
                {team.name}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

export default TeamCombobox;