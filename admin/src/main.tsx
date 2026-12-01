import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { RouterProvider } from 'react-router-dom'
import router from './config/router.tsx'

import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from './config/queryClient.ts'
import Toaster from './components/Toaster.tsx'


createRoot(document.getElementById('root')!).render(
  <StrictMode>
   
   <QueryClientProvider client={queryClient}>
    <RouterProvider router={router} ></RouterProvider>
      <Toaster
      
/>

    </QueryClientProvider>

   
    
  </StrictMode>,
)
