import { useState } from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppButton } from '../../components/AppButton';
import { Screen } from '../../components/Screen';
import { Sheet } from '../../components/Sheet';
import { createBlankLayout, forkLayout } from '../../layouts/editing';
import { useLayouts } from '../../layouts/LayoutsProvider';
import {
  exportLayoutJson,
  parseImportedLayout,
} from '../../layouts/serialization';
import { Layout } from '../../layouts/types';
import {
  uniqueLayoutName,
  useEditableLayout,
} from '../../layouts/useEditableLayout';
import { ScreenProps } from '../../navigation/types';
import { useTheme } from '../../themes/ThemeProvider';
import { LayoutCard } from './LayoutCard';

const COLUMNS = 3;
const GAP = 10;

export function LayoutsScreen({ navigation }: ScreenProps<'Layouts'>) {
  const { colors } = useTheme().theme;
  const { layouts, activeLayout, setActiveLayout, saveLayout, deleteLayout } =
    useLayouts();
  const toEditable = useEditableLayout();
  const [gridWidth, setGridWidth] = useState(0);
  const [exporting, setExporting] = useState<Layout | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const cardWidth = Math.floor((gridWidth - GAP * (COLUMNS - 1)) / COLUMNS);

  const edit = (layout: Layout) =>
    navigation.navigate('LayoutEditor', { layoutId: toEditable(layout).id });

  const duplicate = (layout: Layout) =>
    saveLayout(
      forkLayout(layout, uniqueLayoutName(`${layout.name} copy`, layouts)),
    );

  const createBlank = () => {
    const blank = createBlankLayout(uniqueLayoutName('New layout', layouts));
    saveLayout(blank);
    navigation.navigate('LayoutEditor', { layoutId: blank.id });
  };

  const confirmDelete = (layout: Layout) =>
    Alert.alert('Delete layout?', `"${layout.name}" will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteLayout(layout.id),
      },
    ]);

  const handleImport = () => {
    const result = parseImportedLayout(importText, layouts);
    if (!result.ok) {
      setImportError(result.error);
      return;
    }
    saveLayout(result.layout);
    setActiveLayout(result.layout.id);
    setImportOpen(false);
    setImportText('');
    setImportError(null);
  };

  const exportedJson = exporting ? exportLayoutJson(exporting) : '';

  return (
    <Screen
      title="Layouts"
      onBack={navigation.goBack}
      actions={
        <View style={styles.headerActions}>
          <AppButton
            label="Import"
            onPress={() => {
              setImportError(null);
              setImportOpen(true);
            }}
          />
          <AppButton
            label="+ New layout"
            variant="primary"
            onPress={createBlank}
          />
        </View>
      }
    >
      <ScrollView
        onLayout={event => setGridWidth(event.nativeEvent.layout.width)}
        contentContainerStyle={styles.grid}
      >
        {gridWidth > 0 &&
          layouts.map(layout => (
            <LayoutCard
              key={layout.id}
              layout={layout}
              width={cardWidth}
              active={layout.id === activeLayout.id}
              onUse={() => setActiveLayout(layout.id)}
              onEdit={() => edit(layout)}
              onDuplicate={() => duplicate(layout)}
              onExport={() => setExporting(layout)}
              onDelete={layout.preset ? undefined : () => confirmDelete(layout)}
            />
          ))}
      </ScrollView>

      {exporting && (
        <Sheet
          title={`Export ${exporting.name}`}
          onClose={() => setExporting(null)}
          widthPercent={80}
        >
          <ScrollView
            style={[
              styles.jsonBox,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            <Text selectable style={[styles.jsonText, { color: colors.text }]}>
              {exportedJson}
            </Text>
          </ScrollView>
          <View style={styles.sheetActions}>
            <AppButton label="Close" onPress={() => setExporting(null)} />
            <AppButton
              label="Share JSON"
              variant="primary"
              onPress={() =>
                Share.share({
                  message: exportedJson,
                  title: `${exporting.name}.json`,
                })
              }
            />
          </View>
        </Sheet>
      )}

      {importOpen && (
        <Sheet
          title="Import layout JSON"
          onClose={() => setImportOpen(false)}
          widthPercent={80}
          alignTop
        >
          <TextInput
            value={importText}
            onChangeText={text => {
              setImportText(text);
              if (importError) {
                setImportError(null);
              }
            }}
            placeholder="Paste exported layout JSON here…"
            placeholderTextColor={colors.textMuted}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            disableFullscreenUI
            style={[
              styles.importInput,
              {
                color: colors.text,
                backgroundColor: colors.background,
                borderColor: importError ? colors.danger : colors.border,
              },
            ]}
          />
          {importError && (
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {importError}
            </Text>
          )}
          <View style={styles.sheetActions}>
            <AppButton label="Cancel" onPress={() => setImportOpen(false)} />
            <AppButton
              label="Import"
              variant="primary"
              onPress={handleImport}
            />
          </View>
        </Sheet>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    paddingBottom: 12,
  },
  jsonBox: {
    maxHeight: 190,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  jsonText: {
    fontFamily: 'monospace',
    fontSize: 11,
  },
  importInput: {
    minHeight: 120,
    maxHeight: 180,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    fontFamily: 'monospace',
    fontSize: 11,
    textAlignVertical: 'top',
  },
  errorText: {
    fontSize: 12,
  },
  sheetActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
});
