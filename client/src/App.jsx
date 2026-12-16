import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Register from './pages/Register';
import Login from './pages/Login';
import MyFridge from './pages/MyFridge';
import WhatCanICook from './pages/WhatCanICook';
import ShoppingList from './pages/ShoppingList';
import BrowseRecipes from './pages/BrowseRecipes';
import RecipeDetails from './pages/RecipeDetails';
import SavedRecipes from './pages/SavedRecipes';
import ShareRecipe from './pages/ShareRecipe';
import Community from './pages/Community';
import AboutContact from './pages/AboutContact';
import NotFound from './pages/NotFound';

const protect = (element) => <ProtectedRoute>{element}</ProtectedRoute>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/fridge" element={protect(<MyFridge />)} />
        <Route path="/cook" element={<WhatCanICook />} />
        <Route path="/shopping" element={protect(<ShoppingList />)} />
        <Route path="/recipes" element={<BrowseRecipes />} />
        <Route path="/recipes/:id" element={<RecipeDetails />} />
        <Route path="/saved" element={protect(<SavedRecipes />)} />
        <Route path="/share" element={protect(<ShareRecipe />)} />
        <Route path="/share/:id/edit" element={protect(<ShareRecipe />)} />
        <Route path="/community" element={<Community />} />
        <Route path="/about" element={<AboutContact />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
