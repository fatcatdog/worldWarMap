// DOM Elements
const loadingScreen = document.getElementById('loading-screen');
const loadingSubtitle = document.querySelector('.loading-subtitle');
const progressFill = document.querySelector('.progress-fill');
const globeContainer = document.getElementById('globe-container');
const countryInfo = document.getElementById('country-info');

// Update loading progress
function updateProgress(percent, message) {
  progressFill.style.width = `${percent}%`;
  if (message) loadingSubtitle.textContent = message;
}

// Hide loading screen
function hideLoadingScreen() {
  loadingScreen.classList.add('hidden');
  globeContainer.classList.add('visible');
}

// Show country name with auto-hide
let countryTimeout;
function showCountryName(name) {
  clearTimeout(countryTimeout);
  countryInfo.textContent = name;
  countryInfo.classList.add('visible');

  // Auto-hide after 3 seconds
  countryTimeout = setTimeout(() => {
    countryInfo.classList.remove('visible');
  }, 3000);
}

// Get country name from properties (handles different GeoJSON formats)
function getCountryName(properties) {
  return properties.ADMIN
    || properties.name
    || properties.NAME
    || properties.NAME_LONG
    || properties.SOVEREIGNT
    || properties.admin
    || properties.sovereignt
    || 'Unknown';
}

// Fetch user's location based on IP
async function getUserLocation() {
  try {
    const response = await fetch('https://ipapi.co/json/');
    const data = await response.json();
    if (data.latitude && data.longitude) {
      return {
        lat: data.latitude,
        lng: data.longitude,
        country: data.country_name || null
      };
    }
  } catch (error) {
    console.log('Could not detect location, using default view');
  }
  return null;
}

// Defer heavy work to prevent browser "unresponsive" warning
// Let the loading screen render first, then start loading
setTimeout(() => {
  initGlobe();
}, 100);

async function initGlobe() {
  updateProgress(5, 'Detecting your location...');

  // Get user location while other things load
  const userLocation = await getUserLocation();

  updateProgress(10, 'Initializing globe...');

  // Country data URL
  const COUNTRIES_URL = 'https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson';

  // Initialize the globe (lighter operation)
  const globe = Globe()
    .globeImageUrl('//unpkg.com/three-globe/example/img/earth-dark.jpg')
    .backgroundImageUrl('//unpkg.com/three-globe/example/img/night-sky.png')
    .polygonCapColor(() => 'rgba(100, 150, 200, 0.6)')
    .polygonSideColor(() => 'rgba(100, 150, 200, 0.2)')
    .polygonStrokeColor(() => '#fff')
    .polygonAltitude(0.01)
    (globeContainer);

  // Auto-rotate the globe
  globe.controls().autoRotate = true;
  globe.controls().autoRotateSpeed = 0.5;

  // Stop auto-rotate when user interacts
  globe.controls().addEventListener('start', () => {
    globe.controls().autoRotate = false;
  });

  // Resume auto-rotate after inactivity
  let inactivityTimer;
  globe.controls().addEventListener('end', () => {
    clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(() => {
      globe.controls().autoRotate = true;
    }, 5000);
  });

  // Handle window resize
  window.addEventListener('resize', () => {
    globe.width(window.innerWidth);
    globe.height(window.innerHeight);
  });

  updateProgress(30, 'Loading country borders...');

  // Load country data
  fetch(COUNTRIES_URL)
    .then(res => {
      updateProgress(50, 'Processing map data...');
      return res.json();
    })
    .then(countries => {
      updateProgress(70, 'Rendering countries...');

      // Debug: log sample country to see property names
      console.log('Sample country data:', countries.features[0]);

      // Use requestAnimationFrame to break up the heavy work
      requestAnimationFrame(() => {
        globe.polygonsData(countries.features);

        // Handle country clicks
        globe.onPolygonClick((polygon, event, coords) => {
          console.log('Clicked polygon:', polygon); // Debug: see what data we get
          if (polygon && polygon.properties) {
            console.log('Properties:', polygon.properties); // Debug: see available properties
            const countryName = getCountryName(polygon.properties);
            console.log('Country name:', countryName); // Debug: see extracted name
            showCountryName(countryName);

            // Rotate to clicked location
            if (coords && coords.lat !== undefined) {
              globe.pointOfView({ lat: coords.lat, lng: coords.lng, altitude: 1.5 }, 1000);
            }
          }
        });

        // Handle hover effects
        globe.onPolygonHover(polygon => {
          document.body.style.cursor = polygon ? 'pointer' : 'default';

          globe
            .polygonCapColor(d => d === polygon ? 'rgba(255, 200, 100, 0.8)' : 'rgba(100, 150, 200, 0.6)')
            .polygonAltitude(d => d === polygon ? 0.04 : 0.01);
        });

        updateProgress(90, 'Almost ready...');

        // Final delay for textures, then focus on user's country
        setTimeout(() => {
          updateProgress(100, 'Complete!');

          // Focus on user's location if detected
          if (userLocation) {
            globe.pointOfView({
              lat: userLocation.lat,
              lng: userLocation.lng,
              altitude: 2
            }, 1500);

            // Show welcome message with country name
            if (userLocation.country) {
              setTimeout(() => {
                showCountryName(userLocation.country);
              }, 1600);
            }
          }

          setTimeout(hideLoadingScreen, 500);
        }, 800);
      });
    })
    .catch(error => {
      console.error('Error loading country data:', error);
      loadingSubtitle.textContent = 'Error loading data. Please refresh.';
    });
}
