// Data is now loaded from component-data.js

// Build dependency graph
const dependencyGraph = {};
const dependentGraph = {};

// Initialize graphs
Object.keys(components).forEach(id => {
  dependencyGraph[id] = [];
  dependentGraph[id] = [];
});

// Populate graphs
relationships.forEach(rel => {
  dependencyGraph[rel.source].push(rel.target);
  dependentGraph[rel.target].push(rel.source);
});

// Get category for a component
function getCategoryForComponent(componentId) {
  for (const [categoryName, categoryValue] of Object.entries(categories)) {
    if (Array.isArray(categoryValue)) {
      // Flat category (Wrappers, Composites, Feature Driven)
      if (categoryValue.includes(componentId)) {
        return categoryName;
      }
    } else {
      // Nested category (Primitives)
      for (const [subcategoryName, componentList] of Object.entries(categoryValue)) {
        if (componentList.includes(componentId)) {
          return `${categoryName} / ${subcategoryName}`;
        }
      }
    }
  }
  return "Unknown";
}

// Calculate dependency depth
function calculateDepth(componentId, visited = new Set()) {
  if (visited.has(componentId)) return 0;
  visited.add(componentId);
  
  const deps = dependencyGraph[componentId];
  if (deps.length === 0) return 0;
  
  let maxDepth = 0;
  deps.forEach(dep => {
    const depth = calculateDepth(dep, new Set(visited));
    maxDepth = Math.max(maxDepth, depth);
  });
  
  return maxDepth + 1;
}

// Get full dependency chain
function getDependencyChain(componentId) {
  const chain = {};
  const visited = new Set();
  
  function traverse(id, level) {
    if (visited.has(id)) return;
    visited.add(id);
    
    if (!chain[level]) chain[level] = [];
    chain[level].push(id);
    
    const deps = dependencyGraph[id];
    deps.forEach(dep => traverse(dep, level + 1));
  }
  
  traverse(componentId, 0);
  return chain;
}

// State management
let currentComponent = null;
let navigationHistory = [];
let isNavigatingFromURL = false; // Flag to prevent circular navigation

// Initialize the app
function init() {
  renderComponentTree();
  setupEventListeners();
  setupRouter();
  
  // Check if there's a hash in the URL on load
  const initialHash = window.location.hash;
  if (initialHash) {
    handleHashChange();
  } else {
    showWelcomeScreen();
  }
}

// Render component tree
function renderComponentTree() {
  const treeContainer = document.getElementById('componentTree');
  treeContainer.innerHTML = '';
  
  Object.entries(categories).forEach(([categoryName, categoryValue]) => {
    const categoryDiv = document.createElement('div');
    categoryDiv.className = 'category';
    categoryDiv.setAttribute('data-category', categoryName);
    
    // Count total components in category
    let totalCount = 0;
    if (Array.isArray(categoryValue)) {
      totalCount = categoryValue.length;
    } else {
      totalCount = Object.values(categoryValue).reduce((sum, list) => sum + list.length, 0);
    }
    
    const categoryHeader = document.createElement('div');
    categoryHeader.className = 'category-header';
    categoryHeader.innerHTML = `
      <span class="category-icon">▶</span>
      <span class="category-name">${categoryName}</span>
      <span class="category-count">${totalCount}</span>
    `;
    
    const categoryItems = document.createElement('div');
    categoryItems.className = 'category-items';
    
    if (Array.isArray(categoryValue)) {
      // Flat category - render components directly
      categoryValue.forEach(componentId => {
        const componentItem = createComponentItem(componentId);
        categoryItems.appendChild(componentItem);
      });
    } else {
      // Nested category - render subcategories
      Object.entries(categoryValue).forEach(([subcategoryName, componentList]) => {
        const subcategoryDiv = document.createElement('div');
        subcategoryDiv.className = 'subcategory';
        subcategoryDiv.setAttribute('data-subcategory', subcategoryName);
        
        const subcategoryHeader = document.createElement('div');
        subcategoryHeader.className = 'subcategory-header';
        subcategoryHeader.innerHTML = `
          <span class="subcategory-icon">▶</span>
          <span class="subcategory-name">${subcategoryName}</span>
          <span class="subcategory-count">${componentList.length}</span>
        `;
        
        const subcategoryItems = document.createElement('div');
        subcategoryItems.className = 'subcategory-items';
        
        componentList.forEach(componentId => {
          const componentItem = createComponentItem(componentId);
          subcategoryItems.appendChild(componentItem);
        });
        
        subcategoryHeader.addEventListener('click', () => toggleSubcategory(subcategoryDiv));
        subcategoryDiv.appendChild(subcategoryHeader);
        subcategoryDiv.appendChild(subcategoryItems);
        categoryItems.appendChild(subcategoryDiv);
      });
    }
    
    categoryHeader.addEventListener('click', () => toggleCategory(categoryDiv));
    categoryDiv.appendChild(categoryHeader);
    categoryDiv.appendChild(categoryItems);
    treeContainer.appendChild(categoryDiv);
  });
}

// Create a component item element
function createComponentItem(componentId) {
  const componentItem = document.createElement('div');
  componentItem.className = 'component-item';
  componentItem.setAttribute('data-component-id', componentId);
  
  const depsCount = dependencyGraph[componentId].length;
  componentItem.innerHTML = `
    <span>${components[componentId].name}</span>
    <span class="component-deps-count">${depsCount}</span>
  `;
  
  componentItem.addEventListener('click', () => selectComponent(componentId, true));
  return componentItem;
}

// Toggle subcategory expansion
function toggleSubcategory(subcategoryDiv) {
  subcategoryDiv.classList.toggle('expanded');
}

// Toggle category expansion
function toggleCategory(categoryDiv) {
  categoryDiv.classList.toggle('expanded');
}

// Select a component
function selectComponent(componentId, isFromSidebar = false) {
  // Validate component ID
  if (!components[componentId]) {
    console.error(`Invalid component ID: ${componentId}`);
    navigateToHome();
    return;
  }
  
  currentComponent = componentId;
  
  // Update navigation history based on source
  if (isFromSidebar) {
    navigationHistory = [componentId];
  } else {
    navigationHistory.push(componentId);
  }
  
  // Update URL hash (only if not already navigating from URL)
  if (!isNavigatingFromURL) {
    updateURL(componentId);
  }
  
  // Update sidebar state
  syncSidebarState(componentId);
  
  // Show component detail
  showComponentDetail(componentId);
  updateBreadcrumbs();
}

// Sync sidebar state with current selection
function syncSidebarState(componentId) {
  // Update active state
  document.querySelectorAll('.component-item').forEach(item => {
    item.classList.remove('active');
  });
  
  const componentItem = document.querySelector(`[data-component-id="${componentId}"]`);
  if (componentItem) {
    componentItem.classList.add('active');
    
    // Expand parent categories and subcategories
    let parent = componentItem.parentElement;
    while (parent) {
      if (parent.classList.contains('subcategory')) {
        parent.classList.add('expanded');
      }
      if (parent.classList.contains('category')) {
        parent.classList.add('expanded');
      }
      parent = parent.parentElement;
    }
    
    // Scroll into view
    const treeContainer = document.querySelector('.component-tree');
    if (treeContainer) {
      componentItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
}

// Show welcome screen
function showWelcomeScreen() {
  document.getElementById('welcomeScreen').style.display = 'flex';
  document.getElementById('componentDetail').style.display = 'none';
  document.getElementById('breadcrumbs').innerHTML = '';
}

// Show component detail
function showComponentDetail(componentId) {
  document.getElementById('welcomeScreen').style.display = 'none';
  document.getElementById('componentDetail').style.display = 'block';
  
  const component = components[componentId];
  const componentName = component.name;
  const category = getCategoryForComponent(componentId);
  const dependencies = dependencyGraph[componentId];
  const dependents = dependentGraph[componentId];
  const depth = calculateDepth(componentId);
  const chain = getDependencyChain(componentId);
  
  // Update header
  document.getElementById('componentName').textContent = componentName;
  document.getElementById('componentCategory').textContent = category;
  document.getElementById('depthIndicator').textContent = `Depth: ${depth}`;
  
  // Update metadata stats
  document.getElementById('componentVersion').textContent = component.version;
  document.getElementById('componentMaturity').textContent = component.maturity;
  document.getElementById('componentImplementations').textContent = component.implementations;
  
  // Calculate and display grade
  const createdDate = new Date(component.createdAt);
  const now = new Date();
  const ageInMonths = (now - createdDate) / (1000 * 60 * 60 * 24 * 30.44);
  let grade = 'Low';
  if (component.implementations >= 15 && ageInMonths > 3) {
    grade = 'High';
  } else if (component.implementations >= 10 || ageInMonths > 3) {
    grade = 'Medium';
  }
  document.getElementById('componentGrade').textContent = grade;
  
  // Update dependencies
  document.getElementById('dependenciesCount').textContent = dependencies.length;
  renderComponentList('dependenciesList', dependencies);
  
  // Update dependents
  document.getElementById('dependentsCount').textContent = dependents.length;
  renderComponentList('dependentsList', dependents);
  
  // Update dependency chain
  renderDependencyChain('dependencyChain', chain);
  
  // Render component feed
  renderComponentFeed(componentId);
  
  // Render mini diagram
  renderMiniDiagram(componentId);
}

// Render component list
function renderComponentList(containerId, componentIds) {
  const container = document.getElementById(containerId);
  
  if (componentIds.length === 0) {
    container.innerHTML = '<div class="empty-state">No dependencies</div>';
    return;
  }
  
  container.innerHTML = '';
  componentIds.forEach(id => {
    const card = document.createElement('div');
    card.className = 'component-card';
    card.innerHTML = `
      <span class="component-card-name">${components[id].name}</span>
      <span class="component-card-arrow">→</span>
    `;
    card.addEventListener('click', () => selectComponent(id, false));
    container.appendChild(card);
  });
}

// Render dependency chain
function renderDependencyChain(containerId, chain) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';
  
  const levels = Object.keys(chain).sort((a, b) => parseInt(a) - parseInt(b));
  
  levels.forEach(level => {
    const levelDiv = document.createElement('div');
    levelDiv.className = 'chain-level';
    
    const label = document.createElement('div');
    label.className = 'chain-level-label';
    label.textContent = level === '0' ? 'Current' : `Level ${level}`;
    
    const componentsDiv = document.createElement('div');
    componentsDiv.className = 'chain-components';
    
    chain[level].forEach(id => {
      const component = document.createElement('div');
      component.className = 'chain-component';
      component.textContent = components[id].name;
      component.addEventListener('click', () => selectComponent(id, false));
      componentsDiv.appendChild(component);
    });
    
    levelDiv.appendChild(label);
    levelDiv.appendChild(componentsDiv);
    container.appendChild(levelDiv);
  });
}

// Update breadcrumbs
function updateBreadcrumbs() {
  const breadcrumbs = document.getElementById('breadcrumbs');
  
  if (navigationHistory.length === 0) {
    breadcrumbs.innerHTML = '';
    return;
  }
  
  // Show last 5 items max
  const displayHistory = navigationHistory.slice(-5);
  const startIndex = navigationHistory.length - displayHistory.length;
  
  breadcrumbs.innerHTML = displayHistory.map((id, displayIndex) => {
    const actualIndex = startIndex + displayIndex;
    const isLast = actualIndex === navigationHistory.length - 1;
    return `
      <div class="breadcrumb-item">
        ${isLast ? 
          `<span>${components[id].name}</span>` : 
          `<a class="breadcrumb-link" data-component-id="${id}" data-index="${actualIndex}">${components[id].name}</a>`
        }
        ${!isLast ? '<span class="breadcrumb-separator">/</span>' : ''}
      </div>
    `;
  }).join('');
  
  // Add click handlers to breadcrumb links
  breadcrumbs.querySelectorAll('.breadcrumb-link').forEach(link => {
    link.addEventListener('click', () => {
      const id = link.getAttribute('data-component-id');
      const index = parseInt(link.getAttribute('data-index'));
      handleBreadcrumbClick(id, index);
    });
  });
}

// Handle breadcrumb navigation
function handleBreadcrumbClick(componentId, index) {
  // Truncate history at this point
  navigationHistory = navigationHistory.slice(0, index + 1);
  
  // Update state without calling selectComponent
  currentComponent = componentId;
  
  // Update URL
  updateURL(componentId);
  
  showComponentDetail(componentId);
  updateBreadcrumbs();
  syncSidebarState(componentId);
}

// Render component feed/changelog
function renderComponentFeed(componentId) {
  const container = document.getElementById('componentFeedList');
  const component = components[componentId];
  const changelog = component.changelog || [];
  
  if (changelog.length === 0) {
    container.innerHTML = '<div class="empty-state">No history available</div>';
    return;
  }
  
  // Sort by date (newest first)
  const sortedChangelog = [...changelog].sort((a, b) => new Date(b.date) - new Date(a.date));
  
  container.innerHTML = '';
  sortedChangelog.forEach(entry => {
    const feedItem = document.createElement('div');
    feedItem.className = 'feed-item';
    
    const date = new Date(entry.date);
    const formattedDate = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    
    feedItem.innerHTML = `
      <div class="feed-item-date">${formattedDate}</div>
      <div class="feed-item-content">${entry.change}</div>
    `;
    
    container.appendChild(feedItem);
  });
}

// Render mini relationship diagram
function renderMiniDiagram(componentId) {
  const container = document.getElementById('miniDiagram');
  const dependencies = dependencyGraph[componentId] || [];
  const dependents = dependentGraph[componentId] || [];
  const currentComponent = components[componentId];
  
  container.innerHTML = '';
  
  const diagram = document.createElement('div');
  diagram.className = 'diagram-layout';
  
  // Section 1: Dependents (components that use this one) - TOP
  const dependentsCol = document.createElement('div');
  dependentsCol.className = 'diagram-column diagram-column-dependents';
  dependentsCol.innerHTML = '<div class="diagram-column-label">Used By ↑</div>';
  
  if (dependents.length === 0) {
    dependentsCol.innerHTML += '<div class="diagram-empty">None</div>';
  } else {
    dependents.forEach(id => {
      const item = document.createElement('div');
      item.className = 'diagram-item';
      item.textContent = components[id].name;
      item.addEventListener('click', () => selectComponent(id, false));
      dependentsCol.appendChild(item);
    });
  }
  
  // Section 2: Current component - MIDDLE
  const currentCol = document.createElement('div');
  currentCol.className = 'diagram-column diagram-column-current';
  currentCol.innerHTML = `
    <div class="diagram-item diagram-item-current">${currentComponent.name}</div>
  `;
  
  // Section 3: Dependencies (components this one uses) - BOTTOM
  const dependenciesCol = document.createElement('div');
  dependenciesCol.className = 'diagram-column diagram-column-dependencies';
  dependenciesCol.innerHTML = '<div class="diagram-column-label">Uses ↓</div>';
  
  if (dependencies.length === 0) {
    dependenciesCol.innerHTML += '<div class="diagram-empty">None</div>';
  } else {
    dependencies.forEach(id => {
      const item = document.createElement('div');
      item.className = 'diagram-item';
      item.textContent = components[id].name;
      item.addEventListener('click', () => selectComponent(id, false));
      dependenciesCol.appendChild(item);
    });
  }
  
  diagram.appendChild(dependentsCol);
  diagram.appendChild(currentCol);
  diagram.appendChild(dependenciesCol);
  container.appendChild(diagram);
}

// Setup event listeners
function setupEventListeners() {
  const searchInput = document.getElementById('searchInput');
  searchInput.addEventListener('input', handleSearch);
}

// Router Setup
function setupRouter() {
  // Listen for hash changes (back/forward button)
  window.addEventListener('hashchange', handleHashChange);
}

// Update URL hash
function updateURL(componentId) {
  const newHash = `#/component/${componentId}`;
  if (window.location.hash !== newHash) {
    window.location.hash = newHash;
  }
}

// Navigate to home (clear hash)
function navigateToHome() {
  window.location.hash = '';
  showWelcomeScreen();
  currentComponent = null;
  navigationHistory = [];
  
  // Clear active state in sidebar
  document.querySelectorAll('.component-item').forEach(item => {
    item.classList.remove('active');
  });
}

// Handle hash change events
function handleHashChange() {
  const hash = window.location.hash;
  
  // Set flag to prevent circular navigation
  isNavigatingFromURL = true;
  
  if (!hash || hash === '#/' || hash === '#') {
    // Home view
    showWelcomeScreen();
    currentComponent = null;
    navigationHistory = [];
    
    // Clear active state in sidebar
    document.querySelectorAll('.component-item').forEach(item => {
      item.classList.remove('active');
    });
  } else {
    // Parse component route
    const match = hash.match(/^#\/component\/([a-z_]+)/);
    
    if (match) {
      const componentId = match[1];
      
      // Validate component exists
      if (components[componentId]) {
        // Check if we're already on this component
        if (currentComponent !== componentId) {
          // Navigate to component (treat as sidebar navigation to reset history)
          selectComponent(componentId, true);
        }
      } else {
        // Invalid component ID - redirect to home
        console.warn(`Component not found: ${componentId}`);
        navigateToHome();
      }
    } else {
      // Invalid hash format - redirect to home
      console.warn(`Invalid URL format: ${hash}`);
      navigateToHome();
    }
  }
  
  // Reset flag
  isNavigatingFromURL = false;
}

// Parse URL and navigate on page load
function parseInitialURL() {
  const hash = window.location.hash;
  
  if (!hash || hash === '#/' || hash === '#') {
    showWelcomeScreen();
    return;
  }
  
  // Parse component route
  const match = hash.match(/^#\/component\/([a-z_]+)/);
  
  if (match) {
    const componentId = match[1];
    
    if (components[componentId]) {
      isNavigatingFromURL = true;
      selectComponent(componentId, true);
      isNavigatingFromURL = false;
    } else {
      // Invalid component - show welcome screen
      navigateToHome();
    }
  } else {
    // Invalid format - show welcome screen
    showWelcomeScreen();
  }
}

// Handle search
function handleSearch(event) {
  const query = event.target.value.toLowerCase();
  
  document.querySelectorAll('.component-item').forEach(item => {
    const componentId = item.getAttribute('data-component-id');
    const componentName = components[componentId].name.toLowerCase();
    
    if (componentName.includes(query)) {
      item.classList.remove('hidden');
    } else {
      item.classList.add('hidden');
    }
  });
  
  // Expand categories and subcategories with matching items
  if (query) {
    document.querySelectorAll('.category').forEach(category => {
      const hasVisible = category.querySelector('.component-item:not(.hidden)');
      if (hasVisible) {
        category.classList.add('expanded');
      }
    });
    
    document.querySelectorAll('.subcategory').forEach(subcategory => {
      const hasVisible = subcategory.querySelector('.component-item:not(.hidden)');
      if (hasVisible) {
        subcategory.classList.add('expanded');
      }
    });
  }
  
  // Update component count
  const visibleCount = document.querySelectorAll('.component-item:not(.hidden)').length;
  document.getElementById('componentCount').textContent = 
    query ? `${visibleCount} of ${Object.keys(components).length} components` : 
    `${Object.keys(components).length} components`;
}

// Initialize the app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}