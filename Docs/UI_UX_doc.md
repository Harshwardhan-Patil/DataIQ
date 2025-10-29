# UI/UX Documentation - AI Data Analysis Platform
> Version: 1.0  
> Last updated: September 24, 2025  
> Author: UI/UX Design Team

## 0. Purpose & how to use this document
This document translates the product-level requirements from `PRD.md` into actionable UI/UX deliverables, design decisions, and implementation-ready specifications. It provides comprehensive guidance for implementing the dual-path data analysis platform with real-time processing, web scraping, and Power BI integration using Tailwind CSS v4, shadcn/ui, and Framer Motion.

**Technology Assumptions:**
- Tailwind CSS v4.0 (latest stable)
- shadcn/ui v2.0+ (React components)
- Framer Motion v11.0+ (animations)
- Plotly.js v2.26+ (data visualization)

**References:**
- PRD: `PRD.md`
- Implementation notes: `implementation.md`
- Project structure: `project_structure.md`
- Design system repository: Figma workspace (to be created)
- Component library: Storybook instance (to be deployed)

---

## 1. Executive summary
The AI-powered data collection, cleaning, and statistical analysis platform provides users with two distinct pathways: uploading existing datasets or requesting data collection through natural language prompts. The platform features real-time processing feedback, comprehensive data cleaning, statistical analysis, and Power BI integration.

**Target user personas** (from PRD):
- **Primary**: Business analysts with existing datasets
- **Secondary**: Market researchers needing fresh data
- **Tertiary**: Consultants requiring specific market insights

**Primary UX goals & success metrics:**
- Average session duration > 20 minutes
- 90% of files processed successfully within 2 minutes
- 80% of scraping requests completed within 5 minutes
- Real-time dashboard updates with <200ms latency
- 4.5+ star rating from user feedback

---

## 2. Extracted UI/UX requirements (from PRD)

### Core Feature Mapping

| PRD Feature | User Goal | Main Screens Required | Implementation Priority | Notes |
|-------------|-----------|----------------------|------------------------|-------|
| **Dual-Path Data Input** | Choose between file upload or data collection request | Home, Upload, Scraping Request | High | Smart routing based on user selection |
| **Data Preview & Validation** | Immediately see data quality and structure | Data Preview Modal, Validation Dashboard | High | Real-time profiling with WebSocket updates |
| **Live Processing Dashboard** | Monitor progress and receive updates | Processing Dashboard, Progress Components | Critical | WebSocket-based real-time communication |
| **Data Cleaning Pipeline** | Clean and prepare data for analysis | Cleaning Workflow, Quality Metrics | High | 9-step cleaning process with visual feedback |
| **Statistical Analysis** | Generate insights and statistical summaries | Analysis Dashboard, Results Visualization | High | 6 types of analysis with interactive charts |
| **Web Scraping Module** | Request data collection via natural language | Scraping Interface, Progress Tracker | Medium | AI prompt interpretation with source preview |
| **AI Integration** | Receive intelligent suggestions and insights | AI Insights Panel, Suggestion Cards | Medium | Context-aware recommendations |
| **Visualization & Export** | View results and export to Power BI | Charts Gallery, Export Interface | High | Plotly.js integration with Power BI export |
| **User Authentication** | Secure access and project management | Login, Register, Project Dashboard | Critical | JWT-based authentication |

---

## 3. Design system (tokens, components & rules)

### 3.1 Design tokens (Tailwind CSS v4 Configuration)

**Color Tokens**
```css
/* CSS Custom Properties for Tailwind CSS v4 */
:root {
  /* Primary Brand Colors */
  --color-primary-50: #eff6ff;
  --color-primary-100: #dbeafe;
  --color-primary-500: #3b82f6;
  --color-primary-600: #2563eb;
  --color-primary-700: #1d4ed8;
  
  /* Semantic Colors */
  --color-success: #10b981;
  --color-warning: #f59e0b;
  --color-error: #ef4444;
  --color-info: #06b6d4;
  
  /* Neutral Scale */
  --color-gray-50: #f9fafb;
  --color-gray-100: #f3f4f6;
  --color-gray-200: #e5e7eb;
  --color-gray-500: #6b7280;
  --color-gray-700: #374151;
  --color-gray-900: #111827;
  
  /* Background & Surface */
  --color-bg-primary: #ffffff;
  --color-bg-secondary: #f9fafb;
  --color-surface: #ffffff;
  --color-surface-elevated: #ffffff;
  
  /* Border Colors */
  --color-border-light: #e5e7eb;
  --color-border-medium: #d1d5db;
  --color-border-focus: #3b82f6;
}

/* Dark Mode Support */
@media (prefers-color-scheme: dark) {
  :root {
    --color-bg-primary: #0f172a;
    --color-bg-secondary: #1e293b;
    --color-surface: #1e293b;
    --color-surface-elevated: #334155;
  }
}
```

**Typography Scale**
```css
:root {
  /* Font Families */
  --font-sans: 'Inter', system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
  
  /* Font Sizes (mapped to Tailwind) */
  --text-xs: 0.75rem;    /* 12px */
  --text-sm: 0.875rem;   /* 14px */
  --text-base: 1rem;     /* 16px */
  --text-lg: 1.125rem;   /* 18px */
  --text-xl: 1.25rem;    /* 20px */
  --text-2xl: 1.5rem;    /* 24px */
  --text-3xl: 1.875rem;  /* 30px */
  --text-4xl: 2.25rem;   /* 36px */
  
  /* Line Heights */
  --leading-tight: 1.25;
  --leading-normal: 1.5;
  --leading-relaxed: 1.625;
}
```

**Spacing Scale (8pt Grid System)**
```css
:root {
  --spacing-1: 0.25rem;  /* 4px */
  --spacing-2: 0.5rem;   /* 8px */
  --spacing-3: 0.75rem;  /* 12px */
  --spacing-4: 1rem;     /* 16px */
  --spacing-5: 1.25rem;  /* 20px */
  --spacing-6: 1.5rem;   /* 24px */
  --spacing-8: 2rem;     /* 32px */
  --spacing-10: 2.5rem;  /* 40px */
  --spacing-12: 3rem;    /* 48px */
  --spacing-16: 4rem;    /* 64px */
  
  /* Component-specific spacing */
  --gap-component: var(--spacing-4);
  --gap-section: var(--spacing-8);
  --gap-page: var(--spacing-12);
}
```

**Animation Tokens**
```css
:root {
  /* Durations */
  --duration-fast: 150ms;
  --duration-normal: 200ms;
  --duration-slow: 300ms;
  --duration-slower: 500ms;
  
  /* Easings */
  --ease-in: cubic-bezier(0.4, 0, 1, 1);
  --ease-out: cubic-bezier(0, 0, 0.2, 1);
  --ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
  --ease-bounce: cubic-bezier(0.68, -0.55, 0.265, 1.55);
  
  /* Motion preferences */
  --motion-reduce: 0; /* Override with 1 when prefers-reduced-motion */
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --motion-reduce: 1;
    --duration-fast: 0ms;
    --duration-normal: 0ms;
    --duration-slow: 0ms;
  }
}
```

### 3.2 Component catalogue

#### Button Component

**Purpose**: Primary and secondary actions across the application

**Anatomy**:
```
[Icon?] Label Text [Loading Spinner?]
```

**shadcn/ui Base + Customizations**:
```tsx
// Extended from shadcn/ui Button
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant: 'primary' | 'secondary' | 'ghost' | 'danger'
  size: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: React.ComponentType
}

// Tailwind Classes
const buttonVariants = {
  primary: 'bg-primary-600 hover:bg-primary-700 text-white border-primary-600',
  secondary: 'bg-gray-100 hover:bg-gray-200 text-gray-900 border-gray-200',
  ghost: 'bg-transparent hover:bg-gray-100 text-gray-700',
  danger: 'bg-red-600 hover:bg-red-700 text-white border-red-600'
}
```

**States & Animations**:
- Default: `transition-all duration-200 ease-in-out`
- Hover: `scale-[1.02] shadow-md`
- Active: `scale-[0.98]`
- Loading: Spinner with `animate-spin`
- Disabled: `opacity-60 cursor-not-allowed`

**Framer Motion Variants**:
```tsx
const buttonMotion = {
  whileHover: { scale: 1.02, transition: { duration: 0.15 } },
  whileTap: { scale: 0.98 },
  disabled: { opacity: 0.6, scale: 1 }
}
```

**Accessibility**:
- Semantic `<button>` element
- `aria-pressed` for toggle states
- `aria-label` for icon-only buttons
- `aria-disabled="true"` when loading
- Visible focus ring: `focus-visible:ring-2 focus-visible:ring-primary-500`
- Minimum 44px touch target
- 4.5:1 contrast ratio

**Responsive Behavior**:
- Mobile: Full width in forms (`w-full md:w-auto`)
- Desktop: Inline with auto width
- Touch-friendly sizing on mobile (min-height: 44px)

---

#### Input Component

**Purpose**: Text input, email, password fields with validation

**Anatomy**:
```
[Label]
[Input Field] [Validation Icon?]
[Helper Text / Error Message]
```

**shadcn/ui Integration**:
```tsx
interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  helperText?: string
  variant: 'default' | 'error' | 'success'
  leftIcon?: React.ComponentType
  rightIcon?: React.ComponentType
}

// Base Tailwind Classes
const inputClasses = cn(
  'w-full px-4 py-3 rounded-lg border transition-all duration-200',
  'placeholder:text-gray-500 focus:outline-none focus:ring-2',
  'disabled:bg-gray-50 disabled:cursor-not-allowed'
)
```

**States & Validation**:
- Default: `border-gray-200 focus:border-primary-500 focus:ring-primary-100`
- Error: `border-red-500 focus:ring-red-100 bg-red-50`
- Success: `border-green-500 focus:ring-green-100`
- Disabled: `bg-gray-50 border-gray-200 text-gray-500`

**Framer Motion**:
```tsx
const inputMotion = {
  focus: { scale: 1.01, transition: { duration: 0.15 } },
  error: { x: [0, -5, 5, -5, 0], transition: { duration: 0.4 } }
}
```

**Accessibility**:
- `<label>` element with `for` attribute
- `aria-describedby` for error/helper text
- `aria-invalid="true"` for error states
- `role="textbox"` for complex inputs
- Screen reader announcements for validation

---

#### Modal Component

**Purpose**: Overlay dialogs for forms, confirmations, and detailed views

**Anatomy**:
```
[Backdrop]
  [Modal Container]
    [Header with Close Button]
    [Content Body]
    [Footer with Actions]
```

**shadcn/ui Dialog Integration**:
```tsx
interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  description?: string
  size: 'sm' | 'md' | 'lg' | 'xl' | 'full'
  children: React.ReactNode
}

// Tailwind Classes
const modalSizes = {
  sm: 'max-w-md',
  md: 'max-w-lg', 
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-full m-4'
}
```

**Framer Motion Animations**:
```tsx
const modalVariants = {
  hidden: { 
    opacity: 0, 
    scale: 0.95,
    y: -20 
  },
  visible: { 
    opacity: 1, 
    scale: 1,
    y: 0,
    transition: {
      duration: 0.2,
      ease: [0.4, 0, 0.2, 1]
    }
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: -20,
    transition: { duration: 0.15 }
  }
}

const backdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 }
}
```

**Accessibility**:
- Focus trap within modal
- `role="dialog"` and `aria-modal="true"`
- `aria-labelledby` and `aria-describedby`
- Escape key closes modal
- Focus returns to trigger element
- Scroll lock on body

---

#### Card Component

**Purpose**: Content containers for data displays, dashboards, and grouped information

**shadcn/ui Card Integration**:
```tsx
interface CardProps {
  variant: 'default' | 'elevated' | 'outline' | 'ghost'
  padding: 'sm' | 'md' | 'lg'
  interactive?: boolean
  loading?: boolean
}

const cardVariants = {
  default: 'bg-white border border-gray-200 rounded-lg shadow-sm',
  elevated: 'bg-white border border-gray-200 rounded-lg shadow-lg',
  outline: 'bg-transparent border-2 border-gray-200 rounded-lg',
  ghost: 'bg-gray-50 border-0 rounded-lg'
}
```

**Interactive States**:
```tsx
const interactiveCard = cn(
  'transition-all duration-200 cursor-pointer',
  'hover:shadow-md hover:scale-[1.02]',
  'focus:outline-none focus:ring-2 focus:ring-primary-500'
)
```

---

#### Navigation Component

**Purpose**: Primary application navigation with responsive behavior

**Anatomy**:
```
[Logo/Brand] [Navigation Links] [User Menu/Actions]
```

**Mobile Navigation**:
- Hamburger menu trigger
- Slide-out drawer with overlay
- Touch-friendly menu items

**Tailwind Implementation**:
```tsx
const navClasses = cn(
  'sticky top-0 z-50 bg-white border-b border-gray-200',
  'px-4 sm:px-6 lg:px-8',
  'h-16 flex items-center justify-between'
)

const mobileMenuClasses = cn(
  'fixed inset-y-0 left-0 z-50 w-64',
  'bg-white shadow-xl transform transition-transform',
  'translate-x-0 md:translate-x-[-100%]'
)
```

### 3.3 Animation Guidelines & Implementation

**Micro-interaction Principles**:
- **Purposeful**: Animations should guide user attention and provide feedback
- **Performant**: Use GPU-accelerated properties (transform, opacity)
- **Accessible**: Respect `prefers-reduced-motion`
- **Consistent**: Use design tokens for timing and easing

**Framer Motion Common Patterns**:
```tsx
// Page transitions
const pageTransition = {
  initial: { opacity: 0, x: -20 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 20 },
  transition: { duration: 0.2 }
}

// Stagger animations for lists
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 }
}

// Loading states
const pulseVariants = {
  loading: {
    opacity: [0.5, 1, 0.5],
    transition: {
      duration: 1.5,
      repeat: Infinity,
      ease: "easeInOut"
    }
  }
}
```

**Tailwind Animation Utilities**:
```css
/* Custom animations in tailwind.config.js */
module.exports = {
  theme: {
    extend: {
      animation: {
        'fade-in': 'fadeIn 0.2s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'bounce-subtle': 'bounceSubtle 0.4s ease-out',
        'pulse-slow': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' }
        }
      }
    }
  }
}
```

---

## 4. User flows & wireflows

### Flow 1: File Upload & Analysis Journey

**Goal**: User successfully uploads a dataset and receives statistical analysis
**Persona**: Business analyst with existing CSV file
**Success Metric**: Completion within 5 minutes

**Steps**:
1. **Landing Page** → User selects "Upload Your Own Data"
2. **Upload Interface** → Drag-and-drop file or browse (with file validation)
3. **Data Preview** → Immediate data profiling and quality assessment
4. **Cleaning Workflow** → Review AI suggestions and apply cleaning operations
5. **Analysis Selection** → Choose analysis types based on data characteristics
6. **Results Dashboard** → View interactive visualizations and insights
7. **Export Options** → Download results or export to Power BI

**Wireflow Annotations**:
- **Step 2**: File validation happens immediately with visual feedback
- **Step 3**: WebSocket connection established for real-time updates
- **Step 4**: Each cleaning operation shows before/after preview
- **Step 6**: Charts are interactive with Plotly.js, load progressively

**Animation Usage**:
- File upload: Progress indicator with smooth transitions
- Data preview: Fade-in table rows as they load
- Analysis results: Staggered chart animations

---

### Flow 2: Web Scraping Request Journey

**Goal**: User requests data collection via natural language and receives analysis
**Persona**: Market researcher needing fresh competitor data
**Success Metric**: Data collection completion within 10 minutes

**Steps**:
1. **Landing Page** → User selects "Request Data Collection"
2. **Prompt Interface** → Enter natural language request (e.g., "Analyze hotel prices in Mumbai last week")
3. **AI Interpretation** → System shows understanding and proposed sources
4. **Scraping Progress** → Real-time updates showing data collection
5. **Auto-Processing** → Collected data flows into cleaning pipeline
6. **Results Dashboard** → Analysis results with source credibility scores
7. **Export & Insights** → AI-generated insights about data sources and findings

**Critical UX Considerations**:
- **Step 3**: Clear preview of what will be scraped and from where
- **Step 4**: Progress indicator showing sources being accessed
- **Step 6**: Source credibility prominently displayed

---

### Flow 3: Real-time Processing Dashboard

**Goal**: User monitors progress and stays engaged during processing
**Persona**: Any user with active processing job
**Success Metric**: User remains on page during processing (reduces abandonment)

**Components**:
- **Progress Indicators**: Overall progress and sub-task progress
- **Live Logs**: Streaming processing updates and status messages
- **Data Quality Metrics**: Real-time statistics as data is processed
- **Action Buttons**: Pause, cancel, or modify processing parameters

**WebSocket Integration**:
```tsx
// Real-time progress updates
const progressUpdate = {
  type: 'PROGRESS_UPDATE',
  payload: {
    taskId: string,
    progress: number, // 0-1
    currentStep: string,
    eta: number, // seconds
    qualityMetrics: {
      rowsProcessed: number,
      issuesFound: number,
      issuesResolved: number
    }
  }
}
```

---

## 5. Responsive design rules

### Breakpoint Strategy (Mobile-First)
```css
/* Tailwind CSS Breakpoints */
/* sm: 640px and up (large phones) */
/* md: 768px and up (tablets) */
/* lg: 1024px and up (laptops) */
/* xl: 1280px and up (desktops) */
/* 2xl: 1536px and up (large screens) */
```

### Layout Patterns

**Navigation**:
- Mobile: Hamburger menu with slide-out drawer
- Tablet: Horizontal navigation with dropdown menus
- Desktop: Full horizontal navigation with mega menus

**Dashboard Grid**:
```tsx
// Responsive dashboard layout
<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
  <Card className="md:col-span-2 xl:col-span-1">Overview</Card>
  <Card>Progress</Card>
  <Card>Quality Metrics</Card>
</div>
```

**Data Tables**:
- Mobile: Card-based layout with key information
- Tablet: Horizontal scroll with sticky column headers
- Desktop: Full table with pagination and sorting

**Forms**:
- Mobile: Single column, full-width inputs
- Tablet: Two-column layout for related fields
- Desktop: Optimized column layout with inline validation

### Performance Considerations
- **Lazy loading**: Charts and complex components load on viewport entry
- **Progressive enhancement**: Core functionality works without JavaScript
- **Image optimization**: Responsive images with `srcset` and WebP format
- **Bundle splitting**: Route-based code splitting for faster initial loads

---

## 6. Accessibility (WCAG 2.1 AA) checklist & requirements

### Color & Contrast
- [ ] Text contrast ratio ≥ 4.5:1 for normal text
- [ ] Text contrast ratio ≥ 3:1 for large text (18pt+ or 14pt+ bold)
- [ ] Non-text elements contrast ratio ≥ 3:1
- [ ] Color is not the only means of conveying information
- [ ] Focus indicators are clearly visible with ≥ 3:1 contrast

### Keyboard Navigation
- [ ] All interactive elements are keyboard accessible
- [ ] Logical tab order throughout the interface
- [ ] Skip links provided for main content areas
- [ ] Focus trap implemented in modals and overlays
- [ ] Custom components support arrow keys where appropriate

### Screen Reader Support
- [ ] Semantic HTML elements used correctly (`<button>`, `<nav>`, `<main>`)
- [ ] ARIA labels provided for complex interactions
- [ ] Form labels properly associated with inputs
- [ ] Error messages announced to screen readers
- [ ] Loading states and progress updates announced

### Component-Specific ARIA Patterns

**Data Tables**:
```tsx
<table role="table" aria-label="Dataset preview">
  <thead>
    <tr role="row">
      <th role="columnheader" aria-sort="ascending">Column Name</th>
    </tr>
  </thead>
  <tbody>
    <tr role="row">
      <td role="gridcell">Data value</td>
    </tr>
  </tbody>
</table>
```

**Progress Indicators**:
```tsx
<div 
  role="progressbar" 
  aria-valuenow={progress} 
  aria-valuemin={0} 
  aria-valuemax={100}
  aria-label="Data processing progress"
>
  {progress}% complete
</div>
```

**Live Regions**:
```tsx
<div aria-live="polite" aria-atomic="true" className="sr-only">
  {statusMessage}
</div>
```

### Motion & Animation Accessibility
```css
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

```tsx
// Framer Motion with reduced motion support
const respectsMotion = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { 
    opacity: 1, 
    scale: 1,
    transition: {
      duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.2
    }
  }
}
```

---

## 7. Data visualization guidelines

### Chart Types & Usage

**Statistical Analysis Charts**:
- **Histograms**: Distribution analysis with adjustable bins
- **Scatter Plots**: Correlation analysis with trend lines
- **Heatmaps**: Correlation matrices with color-coded values
- **Box Plots**: Outlier detection and quartile visualization
- **Time Series**: Temporal data with zoom and pan capabilities

**Plotly.js Configuration**:
```tsx
const chartConfig = {
  displayModeBar: true,
  modeBarButtonsToRemove: ['pan2d', 'lasso2d'],
  responsive: true,
  theme: 'plotly_white',
  colorway: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444']
}

// Accessibility for charts
const accessibleChart = {
  layout: {
    font: { size: 14 },
    coloraxis: {
      colorbar: {
        title: 'Values',
        titleside: 'right'
      }
    }
  },
  config: {
    ...chartConfig,
    toImageButtonOptions: {
      format: 'png',
      filename: 'chart',
      height: 500,
      width: 700,
      scale: 1
    }
  }
}
```

**Real-time Chart Updates**:
```tsx
// WebSocket integration for live chart updates
useEffect(() => {
  const updateChart = (newData) => {
    setChartData(prevData => ({
      ...prevData,
      data: [...prevData.data, newData]
    }))
  }

  websocket.on('analysis_update', updateChart)
  return () => websocket.off('analysis_update', updateChart)
}, [])
```

### Dashboard Layout Patterns
- **Overview Cards**: Key metrics in a responsive grid
- **Main Visualization Area**: Primary charts with full-screen option
- **Secondary Panels**: Filters, controls, and supplementary information
- **Action Bar**: Export, share, and configuration options

---

## 8. Handoff & implementation alignment

### Deliverables Checklist

#### Design Assets
- [ ] Complete Figma file with all screens and components
- [ ] Component library with specs and states
- [ ] Design tokens exported as CSS variables
- [ ] Icon library (SVG format with appropriate sizing)
- [ ] Illustration assets for empty states and onboarding

#### Technical Specifications
- [ ] Component props and API documentation
- [ ] Animation specifications with Framer Motion code
- [ ] Responsive behavior documentation with breakpoints
- [ ] Accessibility requirements with ARIA patterns
- [ ] Performance requirements and optimization guidelines

#### Implementation References
- [ ] Tailwind CSS configuration with custom tokens
- [ ] shadcn/ui component customizations and extensions
- [ ] Storybook stories for all components with interactive demos
- [ ] Code snippets for common patterns and layouts
- [ ] WebSocket integration patterns for real-time features

### Code Examples

**Button Component Implementation**:
```tsx
import { motion } from 'framer-motion'
import { Button as ShadcnButton } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: React.ComponentType<{ className?: string }>
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  className,
  disabled,
  ...props
}) => {
  return (
    <motion.div
      whileHover={{ scale: disabled || loading ? 1 : 1.02 }}
      whileTap={{ scale: disabled || loading ? 1 : 0.98 }}
      transition={{ duration: 0.15 }}
    >
      <ShadcnButton
        variant={variant}
        size={size}
        disabled={disabled || loading}
        className={cn(
          'relative transition-all duration-200',
          'focus-visible:ring-2 focus-visible:ring-primary-500',
          className
        )}
        {...props}
      >
        {loading && (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        )}
        {Icon && !loading && (
          <Icon className="mr-2 h-4 w-4" />
        )}
        {children}
      </ShadcnButton>
    </motion.div>
  )
}
```

**Modal Component with Framer Motion**:
```tsx
import { motion, AnimatePresence } from 'framer-motion'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const modalVariants = {
  hidden: { opacity: 0, scale: 0.95, y: -20 },
  visible: { 
    opacity: 1, 
    scale: 1, 
    y: 0,
    transition: { duration: 0.2, ease: [0.4, 0, 0.2, 1] }
  },
  exit: { 
    opacity: 0, 
    scale: 0.95, 
    y: -20,
    transition: { duration: 0.15 }
  }
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <Dialog open={isOpen} onOpenChange={onClose}>
          <DialogContent asChild>
            <motion.div
              variants={modalVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="fixed inset-0 z-50 flex items-center justify-center"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/50"
                onClick={onClose}
              />
              <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
                <DialogHeader>
                  <DialogTitle>{title}</DialogTitle>
                </DialogHeader>
                {children}
              </div>
            </motion.div>
          </DialogContent>
        </Dialog>
      )}
    </AnimatePresence>
  )
}
```

### Storybook Integration

**Component Stories Structure**:
```tsx
// Button.stories.tsx
import type { Meta, StoryObj } from '@storybook/react'
import { Button } from './Button'

const meta: Meta<typeof Button> = {
  title: 'Components/Button',
  component: Button,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component: 'Primary button component with animations and accessibility support'
      }
    }
  },
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: ['primary', 'secondary', 'ghost', 'danger']
    },
    size: {
      control: { type: 'select' },
      options: ['sm', 'md', 'lg']
    }
  }
}

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {
  args: {
    variant: 'primary',
    children: 'Upload Dataset'
  }
}

export const WithIcon: Story = {
  args: {
    variant: 'primary',
    icon: Upload,
    children: 'Upload File'
  }
}

export const Loading: Story = {
  args: {
    variant: 'primary',
    loading: true,
    children: 'Processing...'
  }
}

export const ReducedMotion: Story = {
  args: {
    variant: 'primary',
    children: 'Accessible Button'
  },
  parameters: {
    viewport: {
      defaultViewport: 'mobile1'
    },
    backgrounds: {
      default: 'reduced-motion'
    }
  }
}
```

### Token Export Process
1. **Design Tokens**: Export from Figma using Figma Tokens plugin
2. **CSS Variables**: Generate `tokens.css` with all design values
3. **Tailwind Config**: Update `tailwind.config.js` with custom tokens
4. **TypeScript Types**: Generate type definitions for design tokens
5. **Storybook**: Update Storybook with latest tokens and themes

---

## 9. QA & usability testing plan

### Usability Testing Protocol

**Test Objectives**:
- Validate dual-path user journeys (upload vs. scraping)
- Assess real-time feedback effectiveness
- Evaluate data visualization comprehension
- Test accessibility with assistive technologies

**Test Tasks**:
1. **Upload Analysis Task**: Upload CSV file and complete analysis (Target: <5 min)
2. **Scraping Request Task**: Request hotel pricing data via natural language (Target: <10 min)  
3. **Dashboard Navigation**: Monitor processing and interpret results (Target: 100% task completion)
4. **Export Workflow**: Export results to Power BI format (Target: <2 min)

**Participants**: 8-12 users per persona group
- 4 business analysts (existing data users)
- 4 market researchers (scraping feature users)  
- 2 accessibility users (screen reader/keyboard only)

**Success Metrics**:
- Task completion rate ≥ 90%
- Average task time within targets
- User satisfaction score ≥ 4.5/5
- Zero critical accessibility violations

### Accessibility Testing Checklist

**Automated Testing**:
- [ ] axe-core integration in CI/CD pipeline
- [ ] Lighthouse accessibility audits (score ≥ 95)
- [ ] WAVE browser extension validation
- [ ] Color contrast analyzer verification

**Manual Testing**:
- [ ] Keyboard-only navigation testing
- [ ] Screen reader testing (NVDA, JAWS, VoiceOver)
- [ ] Voice control testing (Dragon NaturallySpeaking)
- [ ] Zoom testing up to 200% magnification
- [ ] High contrast mode verification

**Component-Specific Tests**:
```tsx
// Accessibility test example with Jest and React Testing Library
describe('Button Accessibility', () => {
  test('has proper ARIA attributes', () => {
    render(<Button loading>Processing</Button>)
    
    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveAccessibleName('Processing')
  })

  test('supports keyboard navigation', async () => {
    const handleClick = jest.fn()
    render(<Button onClick={handleClick}>Submit</Button>)
    
    const button = screen.getByRole('button')
    await user.tab()
    expect(button).toHaveFocus()
    
    await user.keyboard('{Enter}')
    expect(handleClick).toHaveBeenCalledTimes(1)
  })
})
```

### Performance Testing

**Core Web Vitals Targets**:
- **LCP (Largest Contentful Paint)**: ≤ 2.5s
- **FID (First Input Delay)**: ≤ 100ms  
- **CLS (Cumulative Layout Shift)**: ≤ 0.1
- **FCP (First Contentful Paint)**: ≤ 1.8s

**Real-time Performance Metrics**:
- WebSocket connection time ≤ 200ms
- Dashboard update latency ≤ 100ms
- Chart rendering time ≤ 500ms for standard datasets
- File upload progress accuracy ± 5%

**Load Testing Scenarios**:
```javascript
// K6 load testing example
import { check } from 'k6'
import ws from 'k6/ws'

export let options = {
  stages: [
    { duration: '2m', target: 10 }, // Ramp up
    { duration: '5m', target: 50 }, // Stay at 50 concurrent WebSocket connections
    { duration: '2m', target: 0 },  // Ramp down
  ],
}

export default function () {
  const response = ws.connect('ws://localhost:8000/ws/processing', function (socket) {
    socket.on('open', () => {
      socket.send(JSON.stringify({ type: 'PROCESSING_START', fileId: '123' }))
    })
    
    socket.on('message', (data) => {
      const message = JSON.parse(data)
      check(message, {
        'processing update received': (msg) => msg.type === 'PROGRESS_UPDATE',
        'latency under 200ms': (msg) => msg.timestamp && (Date.now() - msg.timestamp) < 200
      })
    })
  })
}
```

---

## 10. Error handling & edge cases

### Error State Design Patterns

**File Upload Errors**:
- **Invalid format**: Clear message with supported formats list
- **File too large**: Progress bar with size limit indication  
- **Network failure**: Retry mechanism with exponential backoff
- **Parsing errors**: Detailed error location with preview

**Web Scraping Errors**:
- **Rate limiting**: Queue position and estimated wait time
- **Source unavailable**: Alternative source suggestions
- **Partial failure**: Show successfully collected data with gaps indicated
- **Authentication required**: Clear explanation and alternative approaches

**Processing Errors**:
- **Data quality issues**: Visual indicators with resolution suggestions
- **Memory limitations**: Automatic data sampling with user notification
- **Timeout errors**: Option to continue with partial results
- **Analysis failures**: Fallback to basic statistics with explanation

**Error Message Components**:
```tsx
interface ErrorProps {
  type: 'warning' | 'error' | 'info'
  title: string
  message: string
  action?: {
    label: string
    onClick: () => void
  }
  recoverable?: boolean
}

const ErrorState: React.FC<ErrorProps> = ({ type, title, message, action, recoverable }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'p-4 rounded-lg border-l-4',
        {
          'bg-red-50 border-red-400 text-red-700': type === 'error',
          'bg-yellow-50 border-yellow-400 text-yellow-700': type === 'warning',
          'bg-blue-50 border-blue-400 text-blue-700': type === 'info'
        }
      )}
    >
      <div className="flex items-start">
        <AlertCircle className="h-5 w-5 mt-0.5 mr-3 flex-shrink-0" />
        <div className="flex-1">
          <h3 className="font-medium">{title}</h3>
          <p className="mt-1 text-sm">{message}</p>
          {action && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={action.onClick}
              className="mt-2 -ml-2"
            >
              {action.label}
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  )
}
```

### Loading & Empty States

**Progressive Loading Pattern**:
```tsx
const ProgressiveLoader: React.FC = () => {
  return (
    <div className="space-y-4">
      {/* Skeleton for immediate feedback */}
      <div className="animate-pulse space-y-2">
        <div className="h-4 bg-gray-200 rounded w-3/4"></div>
        <div className="h-4 bg-gray-200 rounded w-1/2"></div>
      </div>
      
      {/* Actual content loads progressively */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
      >
        {/* Real content */}
      </motion.div>
    </div>
  )
}
```

---

## 11. Assumptions & questions for stakeholder review

### Design Assumptions
1. **Brand Identity**: Assumed modern, professional brand with blue primary color. Needs brand guidelines confirmation.
2. **User Personas**: Based on PRD descriptions. Requires user research validation.
3. **Technical Constraints**: Assumed modern browser support (ES2020+, CSS Grid). Legacy browser requirements need clarification.
4. **Localization**: Designed for English initially. International requirements need definition.

### Outstanding Questions
1. **Data Privacy**: What are the specific data retention and privacy requirements for uploaded files?
2. **Compliance**: Are there industry-specific compliance requirements (HIPAA, GDPR, SOX)?
3. **Integration**: Beyond Power BI, what other export formats or integrations are needed?
4. **Scale**: What are the expected concurrent user limits and dataset size maximums?
5. **Mobile Usage**: What percentage of users are expected on mobile devices?

### Technical Validation Needed
1. **Animation Performance**: Framer Motion bundle size impact on initial load
2. **WebSocket Scaling**: Connection limits and fallback strategies
3. **Chart Rendering**: Plotly.js performance with large datasets
4. **Browser Support**: Specific version requirements for target browsers

### Future Enhancement Priorities
1. **Advanced Analytics**: Machine learning model integration timeline
2. **Collaboration Features**: Real-time collaboration requirements
3. **API Access**: Public API development roadmap
4. **Mobile App**: Native mobile application development plans

---

## 12. Implementation timeline & milestones

### Phase 1: Foundation (Weeks 1-4)
- **Week 1**: Design system setup, token definition, component library initialization
- **Week 2**: Core components (Button, Input, Modal, Card) with Storybook stories
- **Week 3**: Navigation, layout components, responsive grid system
- **Week 4**: Animation system, accessibility testing integration

### Phase 2: Core Features (Weeks 5-12)  
- **Weeks 5-6**: File upload interface with drag-and-drop and validation
- **Weeks 7-8**: Data preview and real-time processing dashboard
- **Weeks 9-10**: Web scraping interface and progress tracking
- **Weeks 11-12**: Statistical analysis visualization components

### Phase 3: Integration & Polish (Weeks 13-16)
- **Weeks 13-14**: Export interfaces, Power BI integration UI
- **Weeks 15-16**: Performance optimization, accessibility audit, usability testing

### Delivery Milestones
- **Week 4**: Design system and component library complete
- **Week 8**: Core user flows functional and tested  
- **Week 12**: All MVP features implemented and integrated
- **Week 16**: Production-ready UI with full accessibility compliance

This comprehensive UI/UX documentation provides the complete foundation for implementing the AI-powered data analysis platform with modern web technologies, accessibility compliance, and exceptional user experience.