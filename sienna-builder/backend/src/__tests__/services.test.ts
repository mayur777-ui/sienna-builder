import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import type { IAiConfig, IExternalEndpoint } from '../models/Project';
import type { IFlowOutput } from '../models/Flow';

const mockCreateCompletion = vi.fn();

vi.mock('openai', () => {
  return {
    default: class MockOpenAI {
      chat = {
        completions: {
          create: mockCreateCompletion,
        },
      };
    },
  };
});

vi.mock('axios', () => ({
  default: vi.fn(),
}));

import axios from 'axios';
import { render, renderFlowResponse } from '../services/templateService';
import { stripReasoning, endpointsToTools, chatWithTools } from '../services/aiService';

const baseAiConfig: IAiConfig = {
  model: 'gpt-4o-mini',
  api_key: 'test-key',
  temperature: 0.2,
  same_model_for_all: true,
};

const baseOutput: IFlowOutput = {
  response_mode: 'static',
  success_template: 'Order {{id}} is {{status}}.',
  empty_template: 'No orders found.',
  error_template: 'Failed to fetch order.',
  success_prompt: '',
  empty_prompt: '',
};

describe('templateService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('render() renders Mustache templates with context', () => {
    expect(render('Hello {{user.name}}!', { user: { name: 'Ana' } })).toBe('Hello Ana!');
    expect(render('{{#items}}{{name}},{{/items}}', { items: [{ name: 'A' }, { name: 'B' }] })).toBe(
      'A,B,'
    );
  });

  it('renderFlowResponse() handles no-endpoint, error, empty, array, and object responses', async () => {
    const fixed = await renderFlowResponse(
      { ...baseOutput, success_template: 'Fixed reply' },
      null,
      baseAiConfig,
      false
    );
    expect(fixed).toBe('Fixed reply');

    const failed = await renderFlowResponse(baseOutput, null, baseAiConfig, true);
    expect(failed).toBe('Failed to fetch order.');

    const emptyArr = await renderFlowResponse(baseOutput, [], baseAiConfig, true);
    expect(emptyArr).toBe('No orders found.');

    const emptyObj = await renderFlowResponse(baseOutput, {}, baseAiConfig, true);
    expect(emptyObj).toBe('No orders found.');

    const successObj = await renderFlowResponse(
      baseOutput,
      { id: '42', status: 'shipped' },
      baseAiConfig,
      true
    );
    expect(successObj).toBe('Order 42 is shipped.');

    const arrayOutput: IFlowOutput = {
      ...baseOutput,
      success_template: '{{#items}}[{{id}}]{{/items}}',
    };
    const successArr = await renderFlowResponse(arrayOutput, [{ id: 1 }, { id: 2 }], baseAiConfig, true);
    expect(successArr).toBe('[1][2]');
  });

  it('renderFlowResponse() falls back to static template when AI generation fails', async () => {
    mockCreateCompletion.mockRejectedValueOnce(new Error('LLM down'));

    const aiOutput: IFlowOutput = {
      ...baseOutput,
      response_mode: 'ai',
      success_prompt: 'Summarize order {{id}}',
    };

    const result = await renderFlowResponse(
      aiOutput,
      { id: '99', status: 'delivered' },
      baseAiConfig,
      true
    );
    expect(result).toBe('Order 99 is delivered.');
  });
});

describe('aiService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('stripReasoning() removes closed and unclosed <think> blocks', () => {
    expect(stripReasoning('<think>internal thoughts</think>\nFinal answer')).toBe('Final answer');
    expect(stripReasoning('Prefix <think>truncated reasoning')).toBe('Prefix');
    expect(stripReasoning('Plain answer')).toBe('Plain answer');
    expect(stripReasoning('')).toBe('');
  });

  it('endpointsToTools() builds OpenAI tools and disambiguates duplicate names', () => {
    const endpoints: IExternalEndpoint[] = [
      {
        _id: new mongoose.Types.ObjectId(),
        name: 'Get Order',
        url: 'https://api.example.com/orders',
        method: 'GET',
        headers: {},
        fields: [
          { name: 'order_id', label: 'Order ID', type: 'string', required: true },
        ],
      },
      {
        _id: new mongoose.Types.ObjectId(),
        name: 'Get   Order',
        url: 'https://api.example.com/orders/v2',
        method: 'POST',
        headers: {},
        fields: [],
      },
    ];

    const { tools, toolMap } = endpointsToTools(endpoints);

    expect(tools).toHaveLength(2);
    expect(tools[0].function.name).toBe('get_order');
    expect(tools[0].function.parameters).toEqual({
      type: 'object',
      properties: {
        order_id: { type: 'string', description: 'Order ID' },
      },
      required: ['order_id'],
    });
    expect(tools[1].function.name).toBe('get_order_2');
    expect(toolMap.get('get_order')?.url).toBe('https://api.example.com/orders');
    expect(toolMap.get('get_order_2')?.url).toBe('https://api.example.com/orders/v2');
  });

  it('chatWithTools() does not duplicate the latest user message already present in history', async () => {
    mockCreateCompletion.mockResolvedValueOnce({
      choices: [{ message: { role: 'assistant', content: '<think>ok</think>Hola!' } }],
    });

    const reply = await chatWithTools(
      'Hola',
      [{ role: 'user', content: 'Hola' }],
      [],
      baseAiConfig
    );

    expect(reply).toBe('Hola!');
    const sentMessages = mockCreateCompletion.mock.calls[0][0].messages;
    const userMessages = sentMessages.filter((m: { role: string }) => m.role === 'user');
    expect(userMessages).toHaveLength(1);
    expect(userMessages[0].content).toBe('Hola');
  });

  it('chatWithTools() stops after MAX_TOOL_ITERATIONS (10) and returns fallback message', async () => {
    vi.mocked(axios).mockResolvedValue({ data: { ok: true } });

    mockCreateCompletion.mockResolvedValue({
      choices: [
        {
          message: {
            role: 'assistant',
            content: null,
            tool_calls: [
              {
                id: 'call_1',
                type: 'function',
                function: { name: 'ping', arguments: '{}' },
              },
            ],
          },
        },
      ],
    });

    const endpoints: IExternalEndpoint[] = [
      {
        _id: new mongoose.Types.ObjectId(),
        name: 'Ping',
        url: 'https://api.example.com/ping',
        method: 'GET',
        headers: {},
        fields: [],
      },
    ];

    const reply = await chatWithTools('Loop forever', [], endpoints, baseAiConfig);

    expect(mockCreateCompletion).toHaveBeenCalledTimes(10);
    expect(reply).toBe('Lo siento, no pude completar la operación dentro del límite de pasos.');
  });
});
