// import { useRef } from "react"
// import { Button } from "@/components/ui/button"
// import { CardDemo } from "./Login"
// import {
//     NavigationMenu,
//     NavigationMenuContent,
//     NavigationMenuItem,
//     NavigationMenuLink,
//     NavigationMenuList,
//     NavigationMenuTrigger,
// } from "@/components/ui/navigation-menu"
//
// export default function Header() {
//   const loginDialog = useRef<HTMLDialogElement>(null)
//
//   return (
//     <header className="backdrop-blur-lg flex justify-between w-full border-b">
//       <NavigationMenu className="max-w-none flex-none justify-start m-5">
//         <NavigationMenuList className="flex-none justify-start">
//           <NavigationMenuItem>
//             <NavigationMenuTrigger>Projects</NavigationMenuTrigger>
//             <NavigationMenuContent>
//                 <ul className="w-60 text-sm m-1.5">
//                     <li>ECE1724 - Final project</li>
//                     <li>ECE1779 - Final project</li>
//                 </ul>
//             </NavigationMenuContent>
//           </NavigationMenuItem>
//
//           <NavigationMenuItem>
//             <NavigationMenuTrigger>Docs</NavigationMenuTrigger>
//             <NavigationMenuContent>
//                 <ul className="w-60 text-sm m-1.5">
//                     <li>PDFs</li>
//                     <li>Slides</li>
//                 </ul>
//             </NavigationMenuContent>
//           </NavigationMenuItem>
//           <NavigationMenuItem>
//             <NavigationMenuLink href="https://github.com/hidekihill/ECE1724">GitHub</NavigationMenuLink>
//           </NavigationMenuItem>
//
//         </NavigationMenuList>
//         </NavigationMenu>
//           <div className="m-6 text-2xl font-semibold">
//               Project title
//           </div>
//           <div className="m-6">
//             <Button type="button" onClick={() => loginDialog.current?.showModal()}>
//               Login
//             </Button>
//           </div>
//
//
//       <dialog
//         ref={loginDialog}
//         aria-label="Login"
//         className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md bg-transparent p-0 text-foreground backdrop:bg-black/50"
//         onClick={(event) => {
//           if (event.target === event.currentTarget) event.currentTarget.close()
//         }}
//       >
//         <div className="relative">
//           <CardDemo />
//         </div>
//       </dialog>
//     </header>
//   )
// }
