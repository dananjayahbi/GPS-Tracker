'use client'

import Image from 'next/image'
import { useState, useEffect } from 'react'
import { Search } from 'lucide-react'

export default function Header({ onMobileMenuToggle, sidebarCollapsed }) {
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
  }, [])

  if (!isMounted) {
    return (
      <header className="h-16 bg-white border-b border-[#E5E9F0] flex items-center">
        {/* Placeholder for mobile menu */}
        <div className="w-16 border-r border-[#E5E9F0]"></div>
        
        {/* Desktop logo area */}
        <div className={`${sidebarCollapsed ? 'w-24' : 'w-[250px]'} items-center justify-center border-r border-[#E5E9F0] transition-all duration-300 hidden lg:flex`}>
          <Image
            src="/images/component_icons/header/header_logo.png"
            alt="D&O Admin Panel"
            width={120}
            height={32}
            className="object-contain"
          />
        </div>
        
        {/* Rest of header */}
        <div className="flex-1 flex items-center justify-center px-6">
          <div className="relative w-full max-w-md">
            <div className="flex items-center bg-[#F5F7FA] rounded-xl px-4 py-2.5 gap-3 w-full">
              <Search size={16} className="text-[#8A94AD]" />
              <input
                type="text"
                placeholder="Search..."
                className="bg-transparent outline-none text-sm text-[#525B75] placeholder-[#8A94AD] flex-1"
              />
            </div>
          </div>
        </div>
      </header>
    )
  }

  return (
    <header className="h-16 bg-white border-b border-[#E5E9F0] flex items-center">
      {/* Mobile hamburger menu - only visible on mobile */}
      <div className="lg:hidden flex items-center justify-center w-12 md:w-16 border-r border-[#E5E9F0]">
        <button 
          onClick={onMobileMenuToggle}
          className="w-6 md:w-8 h-6 md:h-8 flex items-center justify-center rounded-lg hover:bg-[#F5F7FA] transition-colors"
        >
          <div className="w-4 md:w-5 h-3 md:h-4 flex flex-col justify-between">
            <div className="w-full h-0.5 bg-[#525B75] rounded-full"></div>
            <div className="w-full h-0.5 bg-[#525B75] rounded-full"></div>
            <div className="w-full h-0.5 bg-[#525B75] rounded-full"></div>
          </div>
        </button>
      </div>

      {/* Left side - Logo container with width synced to sidebar (hidden on mobile) */}
      <div className={`hidden lg:flex ${sidebarCollapsed ? 'w-24' : 'w-[250px]'} items-center justify-center border-r border-[#E5E9F0] transition-all duration-300`}>
        {!sidebarCollapsed ? (
          <Image
            src="/images/component_icons/header/header_logo.png"
            alt="D&O Admin Panel"
            width={120}
            height={32}
            className="object-contain"
          />
        ) : (
          <Image
            src="/images/component_icons/header/logo-collapsed.svg"
            alt="D&O Logo"
            width={32}
            height={32}
            className="object-contain"
          />
        )}
      </div>

      {/* Mobile logo - positioned after hamburger menu */}
      <div className="lg:hidden flex items-center pl-2 md:pl-4 flex-1">
        <Image
          src="/images/component_icons/header/header_logo.png"
          alt="D&O Admin Panel"
          width={80}
          height={24}
          className="object-contain md:w-[100px] md:h-[28px]"
        />
      </div>

      {/* Center - Search Bar */}
      <div className="flex flex-1 justify-center px-6">
        <div className="relative w-full max-w-md">
          <div className="flex items-center bg-[#F5F7FA] rounded-xl px-4 py-2.5 gap-3 w-full">
            <Search size={16} className="text-[#8A94AD]" />
            <input
              type="text"
              placeholder="Search..."
              className="bg-transparent outline-none text-sm text-[#525B75] placeholder-[#8A94AD] flex-1"
            />
          </div>
        </div>
      </div>
    </header>
  )
}
