import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createContext, useContext, useState } from 'react';
import { FlatList, StyleSheet, Switch, Text, View } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  combine,
  ShrinkingTabBar,
  useShrinkingTabBarInset,
  useShrinkingTabBarScrollListener,
} from 'react-native-shrinking-tab-bar';

// Scroll any feed: the bar shrinks to icons going down and comes back going up.
// Docs: https://github.com/ninadsutrave/react-native-shrinking-tab-bar
// Glass (react-native-shrinking-tab-bar/glass) works in apps, but Snack can't
// load a package's secondary entry points, so this demo leaves it out.

const Tab = createBottomTabNavigator();
const Options = createContext(null);

// In your app, use useShrinkingTabBarScrollHandler with an Animated.FlatList:
// it runs on the UI thread. Snack doesn't compile packages with the Worklets
// plugin, so this demo uses the plain-JS listener, which works everywhere.

const ITEMS = Array.from({ length: 40 }, (_, i) => i);

function Feed({ title }) {
  const onScroll = useShrinkingTabBarScrollListener();
  const inset = useShrinkingTabBarInset();
  const top = useSafeAreaInsets().top;
  const { options, setOptions } = useContext(Options);

  const toggle = (key) => (value) => setOptions({ ...options, [key]: value });

  return (
    <FlatList
      data={ITEMS}
      keyExtractor={(i) => String(i)}
      onScroll={onScroll}
      scrollEventThrottle={16}
      style={styles.screen}
      contentContainerStyle={{
        paddingTop: top + 16,
        paddingBottom: inset + 16,
      }}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.hint}>Scroll down, then back up.</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Action button</Text>
            <Switch value={options.action} onValueChange={toggle('action')} />
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Hide instead of shrink</Text>
            <Switch value={options.hide} onValueChange={toggle('hide')} />
          </View>
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.thumb} />
          <View style={styles.lines}>
            <View style={[styles.line, { width: '70%' }]} />
            <View style={[styles.line, { width: '45%', opacity: 0.6 }]} />
          </View>
          <Text style={styles.index}>{item + 1}</Text>
        </View>
      )}
    />
  );
}

const icon =
  (name) =>
  ({ color, size, focused }) => (
    <Ionicons
      name={focused ? name : `${name}-outline`}
      color={color}
      size={size}
    />
  );

function Tabs() {
  const { options } = useContext(Options);
  const bar = combine({
    collapseMode: options.hide ? 'hide' : 'icons',
    actionButton: options.action && {
      icon: ({ color, size }) => (
        <Ionicons name="add" color={color} size={size} />
      ),
      onPress: () => {},
      accessibilityLabel: 'New post',
    },
  });

  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <ShrinkingTabBar {...props} {...bar} />}
    >
      <Tab.Screen name="Home" options={{ tabBarIcon: icon('home') }}>
        {() => <Feed title="Home" />}
      </Tab.Screen>
      <Tab.Screen name="Explore" options={{ tabBarIcon: icon('compass') }}>
        {() => <Feed title="Explore" />}
      </Tab.Screen>
      <Tab.Screen
        name="Saved"
        options={{ tabBarIcon: icon('heart'), tabBarBadge: 3 }}
      >
        {() => <Feed title="Saved" />}
      </Tab.Screen>
      <Tab.Screen name="Profile" options={{ tabBarIcon: icon('person') }}>
        {() => <Feed title="Profile" />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

export default function App() {
  const [options, setOptions] = useState({
    action: false,
    hide: false,
  });
  return (
    <SafeAreaProvider>
      <Options.Provider value={{ options, setOptions }}>
        <NavigationContainer>
          <Tabs />
        </NavigationContainer>
      </Options.Provider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F4F6' },
  header: { paddingHorizontal: 20, paddingBottom: 12, gap: 6 },
  title: { fontSize: 32, fontWeight: '700', color: '#111114' },
  hint: { fontSize: 15, color: '#6B6B76', marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  label: { fontSize: 16, color: '#111114' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    gap: 14,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#E6E6EC',
  },
  lines: { flex: 1, gap: 8 },
  line: { height: 10, borderRadius: 5, backgroundColor: '#DADAE2' },
  index: { fontSize: 13, color: '#9B9BA6' },
});
