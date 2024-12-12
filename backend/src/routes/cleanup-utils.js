// Cleanup utilities for photo and meet deletion

async function cleanupPhotoFromAthletes(db, meetId, photoId) {
    try {
      console.log(`Cleaning up photo ${photoId} from athletes in meet ${meetId}`);
      
      // Get all teams
      const teamsSnapshot = await db.collection('teams').get();
      
      for (const teamDoc of teamsSnapshot.docs) {
        const teamId = teamDoc.id;
        
        // Get all athletes in the team
        const athletesSnapshot = await db.collection('teams')
          .doc(teamId)
          .collection('athletes')
          .get();
        
        for (const athleteDoc of athletesSnapshot.docs) {
          const athleteData = athleteDoc.data();
          const entries = athleteData.competition_history?.entries || [];
          
          // Find entries for this meet
          const meetEntry = entries.find(entry => entry.meet_id === meetId);
          if (!meetEntry) continue;
          
          // Remove the specific photo from the meet entry
          const updatedPhotos = meetEntry.photos.filter(photo => 
            photo.photo_id !== photoId
          );
          
          // Update the meet entry with filtered photos
          meetEntry.photos = updatedPhotos;
          
          // If no photos left in meet entry, remove the entire meet entry
          const updatedEntries = updatedPhotos.length > 0 
            ? entries.map(entry => entry.meet_id === meetId ? meetEntry : entry)
            : entries.filter(entry => entry.meet_id !== meetId);
          
          // Update the athlete document
          await db.collection('teams')
            .doc(teamId)
            .collection('athletes')
            .doc(athleteDoc.id)
            .update({
              'competition_history.entries': updatedEntries,
              'system_info.last_updated': new Date().toISOString()
            });
        }
      }
    } catch (error) {
      console.error('Error cleaning up photo from athletes:', error);
      throw error;
    }
  }
  
  async function cleanupMeetFromAthletes(db, meetId) {
    try {
      console.log(`Cleaning up meet ${meetId} from all athletes`);
      
      // Get all teams
      const teamsSnapshot = await db.collection('teams').get();
      
      for (const teamDoc of teamsSnapshot.docs) {
        const teamId = teamDoc.id;
        
        // Get all athletes in the team
        const athletesSnapshot = await db.collection('teams')
          .doc(teamId)
          .collection('athletes')
          .get();
        
        for (const athleteDoc of athletesSnapshot.docs) {
          const athleteData = athleteDoc.data();
          const entries = athleteData.competition_history?.entries || [];
          
          // Remove all entries for this meet
          const updatedEntries = entries.filter(entry => 
            entry.meet_id !== meetId
          );
          
          // Only update if there were changes
          if (updatedEntries.length !== entries.length) {
            await db.collection('teams')
              .doc(teamId)
              .collection('athletes')
              .doc(athleteDoc.id)
              .update({
                'competition_history.entries': updatedEntries,
                'system_info.last_updated': new Date().toISOString()
              });
          }
        }
      }
    } catch (error) {
      console.error('Error cleaning up meet from athletes:', error);
      throw error;
    }
  }
  
  export {
    cleanupPhotoFromAthletes,
    cleanupMeetFromAthletes
  };