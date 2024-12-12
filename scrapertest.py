from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.options import Options
import time

def scrape_athlete(athlete_id):
    chrome_options = Options()
    chrome_options.add_argument('--headless')
    chrome_options.add_argument('--disable-gpu')
    chrome_options.add_argument('--no-sandbox')
    chrome_options.add_argument('--disable-dev-shm-usage')

    driver = webdriver.Chrome(options=chrome_options)
    
    try:
        url = f"https://www.athletic.net/TrackAndField/Athlete.aspx?AID={athlete_id}#/L0"
        driver.get(url)
        
        # Wait for content to load
        wait = WebDriverWait(driver, 20)
        wait.until(EC.presence_of_element_located((By.CLASS_NAME, "panel-default")))
        
        # Give extra time for dynamic content to load
        time.sleep(5)
        
        # Get athlete name
        title = driver.title
        athlete_name = title.split('-')[0].strip()
        
        with open("scraper_test_file.txt", "w") as text_file:
            text_file.write(f"Name: {athlete_name}\n\n")
            text_file.write("Season Records:\n")
            
            # Find the season records section
            season_records = driver.find_elements(By.XPATH, "//h4[contains(text(), 'Season Records')]/ancestor::div[contains(@class, 'panel')]")
            
            for record_panel in season_records:
                tables = record_panel.find_elements(By.TAG_NAME, "table")
                for table in tables:
                    try:
                        # Get event name
                        event_name = table.find_element(By.XPATH, ".//b[contains(@class, 'text-xc')]").text.strip()
                        text_file.write(f"\nEvent: {event_name}\n")
                        
                        # Get all records for this event
                        rows = table.find_elements(By.TAG_NAME, "tr")[1:]  # Skip header row
                        for row in rows:
                            cells = row.find_elements(By.TAG_NAME, "td")
                            if len(cells) >= 3:
                                year = cells[0].text.strip()
                                grade = cells[1].text.strip()
                                time_element = cells[2].find_element(By.TAG_NAME, "a")
                                time_text = time_element.text.strip()
                                
                                # Check for PR marker
                                try:
                                    pr_element = cells[2].find_element(By.XPATH, ".//small[contains(text(), 'PR')]")
                                    text_file.write(f"Year: {year}, Grade: {grade}, Time: {time_text} (PR)\n")
                                except:
                                    text_file.write(f"Year: {year}, Grade: {grade}, Time: {time_text}\n")
                    except Exception as e:
                        print(f"Error processing table: {str(e)}")
                        continue

        return True
    
    except Exception as e:
        print(f"Error: {str(e)}")
        return False
    
    finally:
        driver.quit()

# Get user input for athlete ID
athlete_id = input("Enter the athlete ID: ")
try:
    athlete_id = int(athlete_id)
    if scrape_athlete(athlete_id):
        print(f"Data successfully written to scraper_test_file.txt")
    else:
        print("No data found for this athlete ID")
except ValueError:
    print("Please enter a valid numeric ID")