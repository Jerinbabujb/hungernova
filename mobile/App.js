import React from 'react';
import { Text, View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { AuthProvider, useAuth } from './src/auth';
import { C } from './src/ui';
import { HomeScreen, DonateHubScreen, AssistantScreen } from './src/screens/Home';
import { MapScreen, CenterDetailScreen, DistributionDetailScreen, RequestFoodScreen, DonateFoodScreen, FoodRescueScreen } from './src/screens/Food';
import { DonateGoodsScreen, GoodsScreen, GoodsDetailScreen, NeedsScreen } from './src/screens/Goods';
import { BarterScreen, BarterNewScreen, ProposalsScreen, AuctionsScreen, AuctionDetailScreen, OrdersScreen } from './src/screens/Market';
import { CampaignsScreen, CampaignDetailScreen, DonateScreen, CampaignNewScreen, PartnersScreen } from './src/screens/Money';
import { DeliveriesScreen, TaskDetailScreen, VolunteerScreen } from './src/screens/Ops';
import { RecoveryScreen, RecoveryRequestScreen } from './src/screens/Recovery';
import { AccountScreen, NotificationsScreen, ActivityScreen, SupportScreen } from './src/screens/Account';
import { AdminScreen, InventoryScreen } from './src/screens/Admin';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const icon = (e) => ({ focused }) => <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.55 }}>{e}</Text>;
const header = { headerStyle: { backgroundColor: C.green }, headerTintColor: '#fff', headerTitleStyle: { fontWeight: '800' } };

function Tabs() {
  const { notifications } = useAuth();
  const unread = notifications.filter((n) => !n.read).length;
  return (
    <Tab.Navigator screenOptions={{ ...header, tabBarActiveTintColor: C.green, tabBarLabelStyle: { fontWeight: '700', fontSize: 11 } }}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'HungerNova', tabBarLabel: 'Home', tabBarIcon: icon('🏠') }} />
      <Tab.Screen name="Map" component={MapScreen} options={{ title: 'Find Free Food', tabBarLabel: 'Food map', tabBarIcon: icon('📍') }} />
      <Tab.Screen name="Donate" component={DonateHubScreen} options={{ title: 'Donate', tabBarIcon: icon('💚') }} />
      <Tab.Screen name="Assistant" component={AssistantScreen} options={{ title: 'Help Assistant', tabBarLabel: 'Ask', tabBarIcon: icon('💬') }} />
      <Tab.Screen name="Account" component={AccountScreen} options={{ tabBarIcon: icon('👤'), tabBarBadge: unread || undefined }} />
    </Tab.Navigator>
  );
}

function Root() {
  const { ready } = useAuth();
  if (!ready) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.green} size="large" /></View>;
  const S = (name, component, title) => <Stack.Screen key={name} name={name} component={component} options={{ title }} />;
  return (
    <NavigationContainer theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, primary: C.green } }}>
      <Stack.Navigator screenOptions={header}>
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        {[
          S('CenterDetail', CenterDetailScreen, 'Location'), S('DistributionDetail', DistributionDetailScreen, 'Food distribution'),
          S('RequestFood', RequestFoodScreen, 'Request food'), S('DonateFood', DonateFoodScreen, 'Donate food'), S('FoodRescue', FoodRescueScreen, 'Food rescue'),
          S('DonateGoods', DonateGoodsScreen, 'Donate goods'), S('Goods', GoodsScreen, 'Free items'), S('GoodsDetail', GoodsDetailScreen, 'Item'), S('Needs', NeedsScreen, 'Needs board'),
          S('Barter', BarterScreen, 'Barter & Exchange'), S('BarterNew', BarterNewScreen, 'New listing'), S('Proposals', ProposalsScreen, 'Exchanges'),
          S('Auctions', AuctionsScreen, 'Auctions & Resale'), S('AuctionDetail', AuctionDetailScreen, 'Listing'), S('Orders', OrdersScreen, 'My orders'),
          S('Campaigns', CampaignsScreen, 'Donate money'), S('CampaignDetail', CampaignDetailScreen, 'Campaign'), S('Checkout', DonateScreen, 'Donate'), S('CampaignNew', CampaignNewScreen, 'New campaign'),
          S('Partners', PartnersScreen, 'Partners'), S('Deliveries', DeliveriesScreen, 'Deliveries'), S('TaskDetail', TaskDetailScreen, 'Task'), S('Volunteer', VolunteerScreen, 'Volunteer'),
          S('Recovery', RecoveryScreen, 'Recovery support'), S('RecoveryRequest', RecoveryRequestScreen, 'Confidential request'),
          S('Notifications', NotificationsScreen, 'Notifications'), S('Activity', ActivityScreen, 'My activity'), S('Support', SupportScreen, 'Support & About'),
          S('Admin', AdminScreen, 'Staff dashboard'), S('Inventory', InventoryScreen, 'Inventory'),
        ]}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Root />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
